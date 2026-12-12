import {effectArt} from './effectArt';
import {enemySheetArt} from './enemySheetArt';
import {enemyWeaponArt} from './enemyWeaponArt';
import {map} from './map';
import {createEnemySprite} from './enemyArt';
import ghostTrailFx from './ghostTrailFx';
import {
  sprites, getPreparedSprite, sprite, spriteSilhouette, TAU, spitterTints,
  circle, paintPixelEffect, paintProcessedEffect,
} from './drawSprites';
const {effectFrame}=require('./effectAnimation');
const {weaponSpriteWidth,localBladeRects,shotBladePose}=require('./enemyWeaponGeometry');
const {frameFor:enemyMotionFrame,sheetKey:enemyMotionSheet,walkHeading,clockhandSwingIndex}=require('./enemyMotion');

// Colour of a shot the player sent back (반사): its owner's colour.
function shotTint(shot,me){
  if(shot.owner!=='player')return null;
  const owner=shot.by&&me&&shot.by!==String(me.id)?(map.playerList||[]).find(p=>String(p._id)===shot.by):null;
  return (owner&&owner.color)||(me&&me.color)||null;
}
function paintEnemyWeapon(ctx,type,w,h,radius){
  const key=`enemy-weapon:${type}`;
  const width=weaponSpriteWidth(type,w,h);
  const prepared=getPreparedSprite(ctx,key,width,h,'');
  ctx.save();
  if(prepared){
    ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality='high';
    ctx.drawImage(prepared,-width/2,-radius-h/2,width,h);
  }else{
    ctx.fillStyle=`rgb(${enemyWeaponArt[type].tint||'223,149,111'})`;
    for(const [x,y,bw,bh] of localBladeRects(type,w,h,radius))ctx.fillRect(x,y,bw,bh);
  }
  ctx.restore();
}
function strokeEnemyBladeBounds(ctx,{type,width,length,radius}){
  ctx.save();ctx.shadowBlur=0;ctx.strokeStyle='#ff9a76';ctx.lineWidth=1.5;
  for(const [x,y,w,h] of localBladeRects(type,width,length,radius))ctx.strokeRect(x,y,w,h);
  ctx.restore();
}
function drawOrbitBladeBounds(ctx,blade,x,y){
  ctx.save();ctx.translate(x,y);ctx.rotate(blade.heading+Math.PI/2);
  strokeEnemyBladeBounds(ctx,blade);
  ctx.restore();
}
const paintSaintSword=(ctx,w,h,radius)=>paintEnemyWeapon(ctx,'swordsaint',w,h,radius);
const paintSpinnerSword=(ctx,w,h,radius)=>paintEnemyWeapon(ctx,'spinner',w,h,radius);
const SPINNER_BLADE=[54,22,61];
function paintOrb(ctx,w,h,radius,time,reduced){
  if(time!=null&&paintProcessedEffect(ctx,'guardianOrbCore',0,-radius,w*1.35,time,{reduced}))return;
  if(paintProcessedEffect(ctx,'guardianOrb',0,-radius,w*1.35))return;
  circle(ctx,0,-radius,w/2+3,'#8be9ff33');circle(ctx,0,-radius,w/2,'#bff4ff','#4fc3dd',2);
}
// Every enemy attack uses the same warning language: a dashed warm outline
// whose fill rises as the strike approaches, then a solid flash while it can
// hurt. Only the tint changes for non-damaging fields (frost, wind, magnet).
const HAZARD_TINT={fire:'255,140,60',poison:'170,110,210',frost:'150,215,255',wind:'190,220,240',trap:'230,200,120',echo:'255,200,120',chain:'255,170,120',marker:'230,220,180',saintSlam:'232,184,64',rift:'90,235,255',frenzy:'255,110,200',heal:'114,225,147'};
const ELEMENT_TINT={fire:HAZARD_TINT.fire,frost:HAZARD_TINT.frost,toxic:HAZARD_TINT.poison,rift:HAZARD_TINT.rift};
function drawPoisonBubble(ctx,x,y,r,green){
  circle(ctx,x,y,r,green?'#608e35':'#963bbf',green?'#d7ff98':'#f2bdff',1.4);
}
// Element look for a 변칙 개체's shot (`vfx`), drawn under the shot itself.
function drawShotVariantFx(ctx,shot,x,y,time,reduced){
  const sp=Math.hypot(shot.vx||0,shot.vy||0),r=8,scale=(shot.r||r)/r;
  const bx=sp?-(shot.vx/sp):0,by=sp?-(shot.vy/sp):1,seed=(parseInt(String(shot.id).replace(/\D/g,''),10)||0)%97;
  // Draw in units of the projectile radius so strokes, offsets and particles all scale together.
  ctx.save();ctx.translate(x,y);ctx.scale(scale,scale);
  if(shot.vfx==='fire'){
    for(let i=0;i<(reduced?1:3);i++){
      const age=reduced?.4:(time/260+i/3)%1,d=r*(.4+age*2.2);
      paintProcessedEffect(ctx,'localFlame',bx*d,by*d-4,r*(2.2-age*1.2),time+i*70+seed*13,{reduced,alpha:.9*(1-age*.6)});
    }
  }else if(shot.vfx==='frost'){
    ctx.rotate(Math.atan2(by,bx));
    const trail=ctx.createLinearGradient(0,0,3*r,0);
    trail.addColorStop(0,'#d6f2ffcc');trail.addColorStop(.5,'#468eeaaa');trail.addColorStop(1,'#468eea00');
    ctx.fillStyle=trail;
    ctx.beginPath();ctx.moveTo(0,-r*.5);ctx.lineTo(3*r,0);ctx.lineTo(r,.42*r);ctx.lineTo(0,r*.55);ctx.closePath();ctx.fill();
    const count=reduced?2:scale<.75?3:4;
    for(let i=0;i<count;i++){
      const age=reduced?(i+.5)/count:(time/420+i/count+seed*.013)%1,side=i%2?1:-1;
      ctx.save();ctx.globalAlpha*=1-age*.75;ctx.translate(r*(.8+age*2.3),side*r*(.45+age*.42));ctx.rotate(Math.PI/2+side*.35);
      variantShard(ctx,0,0,r*.15,r*(.4-age*.16),'#559ef1','#e7f6ff');ctx.restore();
    }
  }else if(shot.vfx==='toxic'){
    const length=shot.kind==='spear'?Math.max(72*(shot.sizeScale||1)/scale,r*4):r*4;
    const trail=ctx.createLinearGradient(0,0,bx*length,by*length);
    trail.addColorStop(0,'rgba(223,128,255,.85)');
    trail.addColorStop(.5,'rgba(149,68,197,.6)');
    trail.addColorStop(1,'rgba(149,68,197,0)');
    ctx.lineWidth=r*1.4;ctx.lineCap='round';ctx.strokeStyle=trail;
    ctx.beginPath();ctx.moveTo(0,0);ctx.lineTo(bx*length,by*length);ctx.stroke();
    const count=reduced?2:scale<.75?3:6;
    for(let i=0;i<count;i++){
      const age=reduced?(i+.5)/count:(time/430+i/count+seed*.013)%1;
      const side=i%2?1:-1,d=length*(.15+age*.85),offset=side*r*(.75+age*.55);
      ctx.globalAlpha=1-age*.65;
      drawPoisonBubble(ctx,bx*d-by*offset,by*d+bx*offset,2+age*2,i%2);
    }
  }else if(shot.vfx==='rift'){
    const spin=reduced?0:time/180;
    ctx.lineWidth=1.6;
    for(let i=0;i<3;i++){
      const a=spin+i*TAU/3+seed;
      ctx.strokeStyle=i%2?'#ff78f0':'#08e8f0';
      ctx.beginPath();ctx.moveTo(Math.cos(a)*(r+1),Math.sin(a)*(r+1));
      ctx.lineTo(Math.cos(a+.25)*(r+5),Math.sin(a+.25)*(r+5));ctx.lineTo(Math.cos(a+.45)*(r+3),Math.sin(a+.45)*(r+3));ctx.stroke();
    }
    ctx.rotate(Math.atan2(by,bx));ctx.globalAlpha=.6;ctx.strokeStyle='#08e8f0';
    ctx.beginPath();ctx.moveTo(.7*r,.22*r);ctx.lineTo(1.35*r,-.32*r);ctx.lineTo(1.6*r,.18*r);ctx.lineTo(2.2*r,-.18*r);ctx.stroke();
  }
  ctx.restore();
}
// 변칙 개체가 든 무기: 투사체(drawShotVariantFx)와 같은 원소 표현을 날에도 입힌다.
const WEAPON_VARIANT_GLOW={fire:'#ff7a2a',frost:'#9ee8ff',toxic:'#df91ff',rift:'#08e8f0'};
const SHOT_ELEMENT_PALETTE={
  fire:{filter:'grayscale(1) sepia(1) saturate(5) hue-rotate(-40deg)',fill:'#ec5244',edge:'#852729'},
  frost:{filter:'grayscale(1) sepia(1) saturate(4) hue-rotate(177deg) brightness(1.12)',fill:'#67abff',edge:'#2e539e'},
  toxic:{filter:'grayscale(1) sepia(1) saturate(4) hue-rotate(236deg)',fill:'#c176e8',edge:'#68348e'},
  rift:{filter:'grayscale(1) sepia(1) saturate(4) hue-rotate(127deg)',fill:'#4fdfd4',edge:'#247775'},
};
function withProjectilePalette(ctx,palette,draw){
  if(!palette){draw();return;}
  ctx.save();ctx.filter=palette.filter;draw();ctx.restore();
}
function withWeaponVariant(ctx,variant,draw,glow=true){
  if(!WEAPON_VARIANT_GLOW[variant]){draw();return;}
  ctx.save();ctx.filter=VARIANT_FILTER[variant];
  if(glow){ctx.shadowColor=WEAPON_VARIANT_GLOW[variant];ctx.shadowBlur=10;}
  draw();ctx.restore();
}
// Without `time` it returns the tinted afterimage painter; with it, the current
// blade plus its element particles.
function variantWeaponPainter(type,variant,seed,time,reduced){
  if(!WEAPON_VARIANT_GLOW[variant])return null;
  if(time==null)return (ctx,w,h,radius)=>withWeaponVariant(ctx,variant,()=>paintEnemyWeapon(ctx,type,w,h,radius),false);
  return (ctx,w,h,radius)=>{
    withWeaponVariant(ctx,variant,()=>paintEnemyWeapon(ctx,type,w,h,radius));
    drawWeaponVariantFx(ctx,variant,0,-radius-h/2,-radius+h/2,Math.max(3,w*.5),time,reduced,seed);
  };
}
// Particles along a blade lying on x=cx from y0 (tip) to y1 (hilt), in the blade's frame.
function drawWeaponVariantFx(ctx,variant,cx,y0,y1,half,time,reduced,seed=0){
  const len=y1-y0;
  if(!WEAPON_VARIANT_GLOW[variant]||!(len>0))return;
  ctx.save();ctx.filter='none';
  const rand=i=>{const v=Math.sin(seed*12.9+i*78.2)*43758.5453;return v-Math.floor(v);};
  if(variant==='fire'){
    const n=reduced?1:3;
    for(let i=0;i<n;i++){
      const age=reduced?.4:(time/700+i/n+seed*.017)%1;
      const y=y1-len*(.15+.7*((i+age*.6)/n));
      paintProcessedEffect(ctx,'localFlame',cx+(rand(i)-.5)*half*1.2,y,Math.max(12,half*2.6)*(1.15-age*.45),time+i*80+seed*17,{reduced,alpha:.85*Math.sin(Math.PI*Math.min(.95,Math.max(.05,age)))});
    }
  }else if(variant==='frost'){
    const n=reduced?2:5;
    for(let i=0;i<n;i++){
      const r=rand(i),life=600+r*500,age=reduced?.35:((time+r*life*3)/life)%1;
      const side=i%2?1:-1,y=y0+len*((i+.5)/n),x=cx+side*(half+age*half*2.5);
      ctx.save();ctx.globalAlpha*=Math.min(1,(1-age)*1.5);ctx.translate(x,y);ctx.rotate(side*Math.PI/2+(r-.5)*.8);
      variantShard(ctx,0,0,1.6+r,3+r*2,'#78bcebc9','#ecffff');ctx.restore();
    }
  }else if(variant==='toxic'){
    const n=reduced?2:4;
    for(let i=0;i<n;i++){
      const r=rand(i),age=reduced?.4:(time/900+i/n+r)%1;
      const y=y0+len*(.2+.65*r)+age*half*3,x=cx+(i%2?1:-1)*half*(.6+age*.6);
      ctx.globalAlpha=.8*(1-age);ctx.fillStyle=i%2?'#a850c0':'#7ad04a';
      ctx.beginPath();ctx.arc(x,y,1.4+age*2,0,TAU);ctx.fill();
    }
  }else if(variant==='rift'){
    const n=reduced?2:3,flick=reduced?0:Math.floor(time/120);
    ctx.lineWidth=1.4;
    for(let i=0;i<n;i++){
      const r=rand(i+flick),y=y0+len*r,side=(i+flick)%2?1:-1;
      ctx.strokeStyle=i%2?'#ff78f0':'#08e8f0';
      ctx.beginPath();ctx.moveTo(cx+side*half*.6,y);ctx.lineTo(cx+side*(half+4),y-3);ctx.lineTo(cx+side*(half+2),y+2);ctx.lineTo(cx+side*(half+6),y);ctx.stroke();
    }
  }
  ctx.restore();
}
const SHOT_COLORS={spitRed:['#ff5e57','#7a1616'],golden:['#ff9078','#912c23'],sickle:['#e8d8a0','#6a5a2a'],seed:['#a8a050','#3c3420'],wheel:['#9aa0a8','#3a3026'],glass:['#bff4ff','#2a6070'],spark:['#ff9a4a','#6a2a10'],feather:['#e0f4ff','#3a5a78'],lantern:['#ffe082','#7a4f10'],mud:['#9c7a56','#3d2c1c'],frost:['#a8e6ff','#3a7a9c'],poison:['#a8e04a','#3c5a1a'],potionG:['#7bf08a','#245e30'],potionR:['#ff7d70','#6e2018'],potionB:['#7cc8ff','#1e4a78'],cannonball:['#4b535e','#1e2228'],slag:['#3a2a24','#ff8a3a'],scrapShard:['#3a2a24','#ff8a3a']};
const SPRITE_SCALE={banner:2.1,shellback:1.1,balloon:1.35};
// [base collision diameter, visible canvas long edge]. Keeps hitbox-to-visual
// hierarchy (small < medium ≈ knight < large < elite < boss) without crushing
// detailed imports or blowing up small pack enemies.
const SPRITE_SIZE={
  charger:[72,106],vanguard:[72,106],lancer:[40,132],sickler:[38,72],flea:[32,44],
  shroom:[48,75],lantern:[44,85],leech:[30,80],bell:[52,60],
  mender:[38,50],brood:[46,76],seeder:[42,50],roller:[44,52],
  shotbug:[40,74],hound:[38,56],skeleton:[46,54],skeletonCore:[46,54],salamander:[44,62],
  sculptor:[42,50],herald:[36,48],snail:[44,102],masker:[38,50],
  warden:[68,84],duelist:[64,78],alchemist:[48,75],
  pendulum:[44,58],clockhand:[40,56],bellows:[44,54],knotstump:[48,58],rootlet:[46,71],galewing:[48,73],railCrawler:[36,44],
  clockJudge:[64,80],valveKnight:[64,78],scrapCaptain:[64,78],
  bladedancer:[52,70],smith:[56,72],scrapper:[48,64],gardener:[48,64],bogroot:[64,78],sapling:[36,48],
  gatekeeper:[56,75],gatekeeperB:[56,75],swordsaint:[80,125],crab:[92,125],
  rootcrown:[96,125],forge:[84,125],stormray:[80,125],maestro:[72,125],centipede:[60,125],
  egg:[24,38],balloonPart:[30,48],stake:[28,44],resobell:[32,44],cannon:[32,54],bannerFlag:[32,66],segment:[48,58],
  knot:[68,136],galeHunter:[60,115],slagWarden:[70,106],gateMarshal:[68,103],plateStriker:[70,106],rubbleGuard:[74,110],mortarHermit:[76,110],rootBinder:[68,94],ventKeeper:[64,85],
  forgeTurret:[32,41],windCaller:[58,72],magnet:[140,171],sporeShepherd:[58,69],
  sabreBlade:[36,50],marshalGate:[84,96],rubbleWall:[72,80],rollerWheel:[26,27],
};
// pendulum art is 48x64 and its body (axe excluded) spans rows 26-61, centred on row 43.5 instead of 32.
const PENDULUM_BODY_LIFT=11.5/32;
// The 6-frame pendulum sheets draw the same body larger and centred: 52px tall walking, and a 22px
// shield sweeping against 17px in the one-frame art. These bring both back to the one-frame body size.
// Other entries normalise sheets whose body height differs noticeably from the enemy's main sprite:
// - bladedancerUnarmed (991): 58px vs 42px (bladedancer.png)
// - slagWardenWalk (1047): 52px vs 42px (slag-warden.png / 977)
// - galeHunterArcGlide (796): 42px vs 34px (gale-hunter.png / 1051)
// - lancerSpearThrow (828): 38px vs 54px (143-lancer-sprite-animation.png)
// - sculptorPillarPush (852): 36px vs 45px (160-sculptor-sprite-animation.png / 909-sculptor-walk.png)
const PENDULUM_SHEET_SCALE={
  'enemy-sheet:pendulumWalk':35/52,
  'enemy-sheet:pendulumAxeSweep':17/22,
  'enemy-sheet:bladedancerUnarmed':42/58,
  'enemy-sheet:slagWardenWalk':42/52,
  'enemy-sheet:galeHunterArcGlide':34/42,
  'enemy-sheet:lancerSpearThrow':54/38,
  'enemy-sheet:sculptorPillarPush':45/36,
};
function enemySpriteExtent(art,r){
  const size=SPRITE_SIZE[art];
  return size?r*size[1]/size[0]:r*(SPRITE_SCALE[art]||1);
}
const FACED=new Set(['shellback','lancer','crab','centipede','segment','cannon','railCrawler']);
// Sprites not drawn head-up: the screen angle their head points to in the source image.
// These bodies are drawn from the front or side, with a fixed vertical axis.
const UPRIGHT_ENEMIES=new Set([
  'charger','sickler','shroom','lantern','chick','bell','banner','bannerFlag','mender','magnet','seeder',
  'skeleton','sculptor','herald','balloon','balloonPart','snail','masker','decoy',
  'warden','gatekeeper','duelist','alchemist','pendulum','clockhand','clockJudge','bellows',
  'valveKnight','scrapCaptain','knotstump','rootlet','bladedancer','smith','scrapper','gardener','bogroot','sapling',
  'sabreSentinel','slagWarden','ventKeeper','rootBinder','sporeShepherd','gateMarshal','echoDrummer',
  'bomber','windCaller','mortarHermit','rubbleGuard','plateStriker','forgeTurret','swordsaint','maestro','rootcrown',
  'sabreBlade','marshalGate','rubbleWall','rollerWheel','vanguard',
]);
function drawOrder(list){
  if(!list.some(e=>e.type==='segment'))return list;
  const segs=[],rest=[];
  for(const e of list)(e.type==='segment'?segs:rest).push(e);
  segs.sort((a,b)=>(b.index??0)-(a.index??0));
  return [...segs,...rest];
}
// Bosses get a named health bar at the top of the screen.
const PROJECTILE_ART = {
  wheel: 'wheelShot', seed: 'seedShot',
  glass: 'glassShot', feather: 'featherShot', note: 'musicNote',
  spit: 'spitShot', spitRed: 'spitRedShot', lantern: 'lanternShot', mud: 'mudShot',
  frost: 'frostShot', spark: 'sparkShot', cannonball: 'cannonballShot',
  slag: 'slagShot', scrapShard: 'slagShot',
  potionG: 'potionGreenShot', potionR: 'potionRedShot', potionB: 'potionBlueShot',
};
const SHOT_SHEET_FIT={spark:{frame:40,body:20,cy:13},seed:{frame:32,body:18,cy:16},lantern:{frame:40,w:28,body:17,cy:23}};
function drawPoisonFlask(ctx,k,reduced) {
  const lift=reduced?0:Math.sin(k*Math.PI)*130,size=reduced?26:24+Math.sin(k*Math.PI)*8;
  circle(ctx,0,4,8*(1-.55*Math.sin(k*Math.PI)),'rgba(7,16,24,.35)');
  ctx.save();ctx.translate(0,-lift);
  if(!reduced)ctx.rotate(k*Math.PI*3);
  if(!paintProcessedEffect(ctx,'art385',0,0,size*.66,0,{height:size})){
    ctx.filter=VARIANT_FILTER.toxic;
    sprite(ctx,'potionGreenShot',-size*.33,-size*.5,size*.66,size);
  }
  ctx.restore();
}
function drawPoisonFlaskBurst(ctx,t,r) {
  ctx.save();ctx.globalAlpha*=1-t;
  circle(ctx,0,0,Math.max(4,r*.55*t),'rgba(196,120,240,.35)');
  for(let i=0;i<7;i++){
    const a=i*TAU/7+.4,d=8+t*Math.min(70,r*.5);
    ctx.fillStyle=i%2?'#d9a8ff':'#7b3fae';
    ctx.fillRect(Math.round(Math.cos(a)*d)-2,Math.round(Math.sin(a)*d-12*(1-t))-2,4,4);
  }
  ctx.restore();
}
function drawProjectile(ctx,shot,x,y,time,reduced,halo,tint,{variantTime,showBladeHitboxes}={}) {
  const spinElapsed=shot.st==null||shot.frozen?0:Math.max(0,time-shot.st);
  if(Number.isFinite(shot.turnAim)){
    const t=Math.min(1,((shot.turnT||0)+Math.max(0,time-(shot.st??time)))/(shot.turnMs||450));
    shot={...shot,turnSpin:3*Math.PI*t*t*(3-2*t)};
  }
  const blade=shotBladePose(shot,(shot.spinAngle||0)+spinElapsed/(shot.spinMs||80));
  const direction=(blade?.heading??Math.atan2(shot.vy||0,shot.vx||0))+Math.PI/2;
  const reach=shot.kind==='galeGust'?Math.round((shot.r||50)*1.45)+16:Math.max((shot.r||8)*5,shot.kind==='spear'?85*(shot.sizeScale||1):0,(blade?.length||0)*1.4)+12;
  paintPixelEffect(ctx,x,y,reach,pixels=>{
    if(shot.vfx&&variantTime!=null)drawShotVariantFx(pixels,shot,0,0,variantTime,reduced);
    paintProjectile(pixels,shot,0,0,time,reduced,halo,tint,blade,direction);
  });
  if(blade&&showBladeHitboxes){
    ctx.save();ctx.translate(x,y);ctx.rotate(direction);
    strokeEnemyBladeBounds(ctx,blade);
    ctx.restore();
  }
}
function paintProjectile(ctx,shot,x,y,time,reduced,halo,tint,blade,direction){
  const r=shot.r||8, mine=shot.owner==='player',palette=SHOT_ELEMENT_PALETTE[shot.vfx];
  if(shot.kind==='scratchStone'&&paintProcessedEffect(ctx,'art487',x,y,r*3,time-(shot.firstSeenAt??0),
    {angle:direction-Math.PI/2,reduced}))return;
  if(shot.kind==='guardianOrb'){
    if(shot.art==='recycleShot'&&paintProcessedEffect(ctx,'art400',x,y,r*3,0,
      {angle:direction-Math.PI/2,height:r*3}))return;
    ctx.save();ctx.translate(x,y);ctx.rotate(direction);
    if(!reduced){
      const trail=ctx.createLinearGradient(0,0,0,r*3);
      trail.addColorStop(0,'#bff4ffbb');trail.addColorStop(1,'#4fc3dd00');
      ctx.strokeStyle=trail;ctx.lineWidth=r*.65;ctx.lineCap='round';
      ctx.beginPath();ctx.moveTo(0,0);ctx.lineTo(0,r*3);ctx.stroke();
    }
    paintOrb(ctx,r*2,r*2,0,time,reduced);
    ctx.restore();return;
  }
  if(shot.kind==='galeGust'){
    const age=Math.max(0,time-(shot.firstSeenAt??0)),spin=reduced?0:age/380;
    ctx.save();
    ctx.strokeStyle='rgba(180,235,255,.32)';ctx.lineWidth=2;
    ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.stroke();
    ctx.restore();
    let painted=false;
    for(let i=0;i<6;i++){
      const a=i*Math.PI/3+spin;
      if(paintProcessedEffect(ctx,'galeWindGust',x+Math.cos(a)*r*.55,y+Math.sin(a)*r*.55,r*1.15,age+i*80,
        {reduced,angle:a,height:r*.78}))painted=true;
    }
    if(painted)return;
    ctx.save();ctx.translate(x,y);ctx.rotate(spin);
    ctx.strokeStyle='rgba(191,239,255,.85)';ctx.lineWidth=3;
    for(let i=0;i<6;i++){
      const a=i*Math.PI/3;
      ctx.beginPath();ctx.arc(0,0,r*.78,a,a+.65);ctx.stroke();
    }
    ctx.restore();return;
  }
  if(shot.kind==='poison'){
    if(!paintProcessedEffect(ctx,'poisonShot',x,y,r*3.2,time,{reduced})){
      paintProcessedEffect(ctx,'poisonBubble',x,y,r*3.2,time,{reduced});
    }
    return;
  }
  const baseArt=PROJECTILE_ART[shot.kind];
  const animatedArt=`${baseArt}Animation`;
  const spec=effectArt[animatedArt],animation=sprites[animatedArt];
  const animated=spec&&animation?.complete&&animation.naturalWidth>0;
  const art=animated?animatedArt:baseArt;
  const image=sprites[art];
  const ready=image?.complete&&image.naturalWidth>0;
  if(palette&&shot.swattable&&!mine){
    ctx.save();ctx.translate(x,y);ctx.rotate(direction);
    ctx.strokeStyle='#fff0c3';ctx.lineWidth=Math.min(1.5,r*.15);
    ctx.beginPath();
    ctx.moveTo(-r*1.2,-r*.28);ctx.lineTo(-r*1.45,0);ctx.lineTo(-r*1.2,r*.28);
    ctx.moveTo(r*1.2,-r*.28);ctx.lineTo(r*1.45,0);ctx.lineTo(r*1.2,r*.28);
    ctx.stroke();ctx.restore();
  }
  if(shot.kind==='spear'||blade||ready){
    ctx.save();
    ctx.translate(x,y);
    if(shot.kind==='wheel'){
      if(!reduced){
        if(shot.spinDownAge!=null){
          const d=Math.max(1,shot.spinDownMs||3000);
          const startTime=shot.spinDownStart??((shot.st??time)-shot.spinDownAge);
          const age=Math.min(d,shot.frozen?shot.spinDownAge:Math.max(0,time-startTime));
          const startAngle=startTime/80;
          const endAngle=Math.round((startAngle+d/240)/TAU)*TAU;
          const remain=1-age/d;
          ctx.rotate(startAngle+(endAngle-startAngle)*(1-remain*remain*remain));
        } else ctx.rotate(time/80);
      }
    } else {
      const spinning=shot.kind==='slag'||shot.kind==='scrapShard';
      if(shot.kind!=='note')ctx.rotate(spinning ? (reduced?direction:direction+time/80) : direction);
    }
    if(mine||blade){
      const glow=blade?`rgb(${enemyWeaponArt[blade.type].tint})`:'#ffe4a4';
      ctx.shadowColor=mine&&tint?tint:palette?.fill||glow;
      ctx.shadowBlur=reduced?0:Math.min(8,r*.6);
    }
    if(shot.kind==='spear'){
      const scale=shot.sizeScale||1;
      withProjectilePalette(ctx,palette,()=>sprite(ctx,'lancerSpear',-15*scale,-45*scale,30*scale,90*scale));
    }
    else if(blade){
      if(blade.type==='swordsaint'&&!reduced&&Math.hypot(shot.vx||0,shot.vy||0)>10){
        const step=Math.min(22,blade.length*.18);
        for(let i=3;i>=1;i--){
          const fade=1-i/4;
          ctx.save();
          ctx.shadowBlur=0;
          ctx.translate(0,step*i);
          ctx.globalAlpha*=.36*fade*fade;
          withProjectilePalette(ctx,palette,()=>paintEnemyWeapon(ctx,blade.type,blade.width,blade.length,blade.radius));
          ctx.restore();
        }
      }
      withProjectilePalette(ctx,palette,()=>paintEnemyWeapon(ctx,blade.type,blade.width,blade.length,blade.radius));
    }
    else {
      const half=r+(shot.kind==='feather'||shot.kind==='glass'?3:1);
      const frame=animated?effectFrame(spec,time-(shot.firstSeenAt??0),{reduced}):0;
      const frames=animated?spec.frames:1;
      // These sheets place the body inside a larger frame; the body is sized to the shot and centred on it.
      const fit=animated&&SHOT_SHEET_FIT[shot.kind];
      const size=fit?r*2*fit.frame/fit.body:half*2,w=fit?.w?size*fit.w/fit.frame:size,left=-w/2,top=fit?-size*fit.cy/fit.frame:-half;
      withProjectilePalette(ctx,palette,()=>sprite(ctx,art,left,top,w,size,frame,frames));
      // A returned shot takes on its owner's colour.
      if(mine&&tint){ctx.globalAlpha*=.6;spriteSilhouette(ctx,art,left,top,w,size,tint,frame,frames);}
    }
    ctx.restore();
    if(mine&&ready)circle(ctx,x,y,r+2,null,tint||'#ffe4a488',1.5);
    else if(shot.swattable&&!palette)circle(ctx,x,y,r+2,null,'#fff0c3',1.5);
    return;
  }
  const base=SHOT_COLORS[shot.kind]||['#9be07f','#2f5a2a'];
  const [fill,edge]=mine?[tint||'#ffe4a4','#fff6d8']:palette?[palette.fill,palette.edge]:base;
  if(halo&&!palette)circle(ctx,x,y,r*1.4,fill+'33');
  circle(ctx,x,y,r,fill,shot.swattable&&!palette?'#fff0c3':edge,Math.min(2,r*.25));
}
function enemyPose(enemy) {return enemy;}
const enemyArtKey = e => e.maestroPhantom?'maestro':e.type==='decoy'?'masker':e.type==='skeleton'&&e.phase==='core'?'skeletonCore':e.type==='gatekeeper'&&e.twinB?'gatekeeperB':e.type;
// Raised-fist position per frame of 144-sickler-sprite-animation.png (48x56 frames, fitted
// into a 2r square), as fractions of the frame.
const SICKLER_HANDS=[[.31,.18],[.25,.3],[.25,.2]];
const WALK_STEPS=[0,1,2,1];
// Body sheets step only while the enemy walks, at one slow shared cadence, or once per
// body action; idle enemies hold frame 0 instead of flickering through the sheet.
const ENEMY_WALK_FRAME_MS=240,ENEMY_WALK_MIN_SPEED=8;
function enemyWalkFrame(e,spec,time,offset,reduced){
  if(reduced||Math.hypot(e.vx||0,e.vy||0)<=ENEMY_WALK_MIN_SPEED)return 0;
  return Math.floor((time+offset)/ENEMY_WALK_FRAME_MS)%spec.frames;
}
const NO_FLIP_UPRIGHT=new Set(['balloonPart','bannerFlag','forgeTurret','rootlet','chick']);
const uprightFaceLeft=new Map();
function uprightFacingLeft(e){
  const id=e.id;
  let left=id!=null?uprightFaceLeft.get(id):undefined;
  const acting=e.phase&&e.phase!=='hunt';
  if(acting){
    if(Number.isFinite(e.aimX)&&Math.abs(e.aimX)>.05)left=e.aimX<0;
    else if(Math.abs(e.vx||0)>8)left=e.vx<0;
    else if(Number.isFinite(e.facing))left=Math.cos(e.facing)<0;
  }else{
    if(Math.abs(e.vx||0)>6)left=e.vx<0;
    else if(left===undefined&&Number.isFinite(e.aimX)&&Math.abs(e.aimX)>.05)left=e.aimX<0;
    else if(left===undefined&&Number.isFinite(e.facing))left=Math.cos(e.facing)<0;
  }
  const result=Boolean(left);
  if(id!=null){
    if(uprightFaceLeft.size>512)uprightFaceLeft.clear();
    uprightFaceLeft.set(id,result);
  }
  return result;
}
function shouldFlipUpright(e){
  if(!UPRIGHT_ENEMIES.has(e.type)||NO_FLIP_UPRIGHT.has(e.type))return false;
  return uprightFacingLeft(e);
}
function enemySheetPose(e,art,time,reduced,statusTime){
  let selected=enemyMotionSheet(e,art,statusTime);
  if(art==='rootcrown'&&e.armor>1)selected='rootcrownExposed';
  let key=`enemy-sheet:${selected}`,spec=enemySheetArt[selected];
  if(selected!==art&&!sprites[key]?.naturalWidth){
    selected=art;key=`enemy-sheet:${art}`;spec=enemySheetArt[art];
  }
  const image=sprites[key];
  if(!spec||!image?.complete||!image.naturalWidth)return null;
  const offset=(Number(String(e.id).split('-').pop())||0)*73;
  const actionAge=Number.isFinite(e.bodyActionAt)?statusTime-e.bodyActionAt:-1;
  let frame=0;
  // Per-enemy frame meaning lives in enemyMotion.js; the branches below are older special cases.
  const custom=enemyMotionFrame(e,selected,spec,time,statusTime,reduced,offset);
  if(custom!=null){
    frame=custom;
  }else if(art==='charger'){
    if(e.phase==='charge')frame=reduced?1:Math.floor((time+offset)/240)%2;
    else if(e.phase==='windup')frame=0;
    else frame=2;
  }else if(art==='lancer'){
    if(!reduced&&e.phase==='hunt'&&Math.hypot(e.vx||0,e.vy||0)>8){
      frame=effectFrame(spec,time+offset);
    }
  }else if(art==='duelist'){
    const dirX=Number.isFinite(e.aimX)?e.aimX:Math.abs(e.vx||0)>1?e.vx:Math.cos(e.facing||0);
    if(e.phase==='dash')frame=dirX<0?2:0;
    else if(e.phase==='windup')frame=e.tech===1?(dirX<0?0:2):(dirX<0?2:0);
    else frame=1;
  }else if(art==='sickler'){
    frame=enemyWalkFrame(e,spec,time,offset,reduced);
  }else if(art==='gatekeeper'||art==='gatekeeperB'){
    frame=!reduced&&e.phase==='hunt'&&Math.hypot(e.vx||0,e.vy||0)>8?WALK_STEPS[Math.floor((time+offset)/140)%4]:1;
  }else if(art==='warden'){
    if(e.phase==='windup')frame=0;
    else if(e.phase==='active')frame=2;
    else frame=!reduced&&e.phase==='hunt'&&Math.hypot(e.vx||0,e.vy||0)>8?WALK_STEPS[Math.floor((time+offset)/160)%4]:1;
  }else if(art==='magnet'){
    frame=e.phase==='pull'?1:e.phase==='windup'?2:0;
  }else if(art==='rootcrown'){
    frame=e.phase==='windup'?1:e.phase==='active'?2:0;
  }else if(art==='shroom'){
    if(e.phase==='windup')frame=1;
    else if(!reduced&&e.phase==='hunt'&&Math.hypot(e.vx||0,e.vy||0)>1)frame=Math.floor((time+offset)/220)%2*2;
  }else if(art==='egg'&&e.hatchLeft!=null){
    frame=effectFrame(spec,Math.max(0,spec.duration-e.hatchLeft),{reduced});
  }else if(spec.mode!=='loop'&&actionAge>=0&&actionAge<spec.duration){
    frame=effectFrame(spec,actionAge,{reduced});
  }else if(spec.mode==='loop'){
    frame=enemyWalkFrame(e,spec,time,offset,reduced);
  }
  const pose={key,frame:Math.max(0,Math.min(spec.frames-1,frame)),frames:spec.frames};
  const clockSwing=selected==='clockhandTickSlash'?clockhandSwingIndex(e,statusTime):null;
  if(clockSwing!=null)pose.flip=clockSwing%2===0?!uprightFacingLeft(e):uprightFacingLeft(e);
  else if(spec.followMove)pose.flip=walkHeading(e).left;
  else if(shouldFlipUpright(e))pose.flip=!spec.faceLeft;
  else if(spec.faceLeft)pose.flip=true;
  return pose;
}
// 변칙 개체 (server `variant`): a sprite tint plus particles drawn on the body,
// never a ring around it (docs/EFFECT_DESIGN.md).
const VARIANT_FILTER={
  swift:'saturate(.7) brightness(1.25)',
  frenzy:'sepia(.55) saturate(2.8) hue-rotate(285deg) brightness(1.15)',
  fire:'sepia(.9) saturate(2.6) hue-rotate(-25deg) brightness(1.12)',
  frost:'sepia(.6) saturate(1.8) hue-rotate(160deg) brightness(1.25)',
  toxic:'sepia(.7) saturate(2.4) hue-rotate(235deg) brightness(1.02)',
  split:'contrast(1.15) brightness(1.1)',
  shadow:'grayscale(.7) brightness(.42) contrast(1.25)',
  rift:'saturate(1.7) hue-rotate(140deg) brightness(1.15)',
  golden:'sepia(1) saturate(3.2) hue-rotate(5deg) brightness(1.35)',
  shield:'grayscale(.45) brightness(1.12) contrast(1.1)',
  gravity:'sepia(.7) saturate(2.2) hue-rotate(230deg) brightness(.88)',
};
const fragmentPalettes=new Map();
const DRUM_COLORS=['#8d3b2e','#f5c66c','#f2dfb0','#c68a3c'];
function spitterTint(enemy,time,reduced){
  const target=enemy.charged?1:0;
  const previous=spitterTints.get(enemy.id);
  const step=previous?Math.max(0,time-previous.at)/420:1;
  const progress=previous&&!reduced
    ?Math.max(previous.progress-step,Math.min(previous.progress+step,target))
    :target;
  spitterTints.set(enemy.id,{progress,at:time});
  return progress*progress*(3-2*progress);
}
function chargedSpitterFilter(variant,tint){
  const base=VARIANT_FILTER[variant];
  const charge=ELEMENT_TINT[variant]
    ?`brightness(${1+.18*tint})`
    :`hue-rotate(${-95*tint}deg) saturate(${1+1.4*tint}) brightness(${1+.08*tint})`;
  return base?`${base} ${charge}`:charge;
}
function enemyFragmentPalette(enemy,time,reduced){
  if(!enemy?.type)return [];
  if(enemy.type==='drum')return DRUM_COLORS;
  const art=enemyArtKey(enemy);
  const pose=enemy.type==='gatekeeper'&&enemy.phase==='core'?{key:'gatekeeperCore'}:
    enemySheetPose(enemy,art,time,reduced,Date.now())||{key:art};
  const {key}=pose;
  const img=sprites[key]||(sprites[key]=createEnemySprite(key))||sprites.enemy;
  const tint=enemy.type==='spitter'?(spitterTints.get(enemy.id)?.progress??(enemy.charged?1:0)):0;
  const filter=tint>0?chargedSpitterFilter(enemy.variant,tint*tint*(3-2*tint)):VARIANT_FILTER[enemy.variant];
  return spriteFragmentPalette(pose,filter,img);
}
function spriteFragmentPalette({key,frame=0,frames=1},filter='none',img=sprites[key]){
  if(!img||img.complete===false)return [];
  const width=(img.naturalWidth||img.width)/frames,height=img.naturalHeight||img.height;
  if(!width||!height)return [];
  const cacheKey=`${key}:${frame}:${frames}:${filter}`;
  const cached=fragmentPalettes.get(cacheKey);
  if(cached)return cached;
  const canvas=document.createElement('canvas');
  canvas.width=width;canvas.height=height;
  const ctx=canvas.getContext('2d');
  if(!ctx){canvas.width=0;canvas.height=0;return [];}
  ctx.filter=filter;
  ctx.drawImage(img,frame*width,0,width,height,0,0,width,height);
  const pixels=ctx.getImageData(0,0,width,height).data;
  canvas.width=0;canvas.height=0;
  const colors=[];
  for(let i=0;i<pixels.length;i+=4){
    if(pixels[i+3]>=128)colors.push(`rgb(${pixels[i]},${pixels[i+1]},${pixels[i+2]})`);
  }
  if(fragmentPalettes.size>=96)fragmentPalettes.delete(fragmentPalettes.keys().next().value);
  fragmentPalettes.set(cacheKey,colors);
  return colors;
}
const variantSeed=e=>{const n=Number(String(e.id).replace(/\D/g,''));return Number.isFinite(n)?n%97:0;};
function variantShard(ctx,x,y,w,h,fill,edge){
  ctx.beginPath();
  ctx.moveTo(x,y-h);ctx.lineTo(x+w,y-h*.18);
  ctx.lineTo(x+w*.48,y+h);ctx.lineTo(x-w,y+h*.32);ctx.closePath();
  ctx.fillStyle=fill;ctx.fill();
  ctx.strokeStyle=edge;ctx.lineWidth=1;
  ctx.beginPath();ctx.moveTo(x,y-h);ctx.lineTo(x-w*.18,y+h*.2);
  ctx.lineTo(x+w*.48,y+h);ctx.stroke();
}
function drawRiftPortal(ctx,x,y,r,open,time,reduced,warning){
  const height=r*(.68+.32*open),width=r*(.28+.24*open);
  ctx.save();ctx.translate(x,y);ctx.rotate(-.23);
  ctx.beginPath();ctx.moveTo(0,-height);ctx.lineTo(width*.6,-height*.48);ctx.lineTo(width,height*.08);
  ctx.lineTo(width*.65,height*.58);ctx.lineTo(0,height);ctx.lineTo(-width*.7,height*.48);
  ctx.lineTo(-width,-height*.05);ctx.lineTo(-width*.62,-height*.55);ctx.closePath();
  const core=ctx.createLinearGradient(-width,0,width,0);
  core.addColorStop(0,'#2e1643');core.addColorStop(.52,'#090b21');core.addColorStop(1,'#177080');
  ctx.fillStyle=core;ctx.fill();
  if(warning){ctx.setLineDash([5,4]);ctx.lineDashOffset=reduced?0:-time/37;}
  ctx.lineWidth=4;ctx.strokeStyle='#66438f';ctx.stroke();
  ctx.lineWidth=1.5;ctx.strokeStyle='#b9fbff';ctx.stroke();
  ctx.setLineDash([]);
  for(let i=0;i<4;i++){
    const side=i%2?1:-1,phase=reduced?.5:(time/580+i*.26)%1;
    variantShard(ctx,side*width*(.8+phase*.65),height*(i*.48-.72-phase*.2),2,3.7,'#bd82ef','#dbffff');
  }
  ctx.restore();
}
// Outer frame: drawn after translate(x,y), before the body is rotated.
const goldenTrails=new Map();
function drawVariantBack(ctx,e,time,reduced){
  const seed=variantSeed(e);
  if(e.variant==='rift'){
    if(e.riftTo&&e.riftLeft>0){
      const open=Math.max(0,1-e.riftLeft/(e.riftWarnMs||600));
      const dx=e.riftTo.x-e.x,dy=e.riftTo.y-e.y;
      paintPixelEffect(ctx,0,0,Math.hypot(dx,dy)+e.r*2+8,pixels=>{
        pixels.setLineDash([6,7]);pixels.strokeStyle='#bb8cecb0';pixels.lineWidth=2.5;
        pixels.beginPath();pixels.moveTo(0,0);pixels.lineTo(dx,dy);pixels.stroke();
        pixels.setLineDash([]);
        drawRiftPortal(pixels,dx,dy,e.r*1.45,open,time,reduced,true);
        drawRiftPortal(pixels,0,0,e.r*1.12,open,time,reduced,true);
      });
    }
    if(e.riftAge!=null&&e.riftAge<450&&Number.isFinite(e.riftFromX)){
      const k=Math.min(1,e.riftAge/450);
      ctx.save();ctx.globalAlpha*=1-k;
      drawRiftPortal(ctx,e.riftFromX-e.x,e.riftFromY-e.y,e.r*1.4,1-k,time,reduced,false);
      drawRiftPortal(ctx,0,0,e.r*1.25,1-k,time,reduced,false);
      ctx.restore();
    }
  }else if(e.variant==='golden'){
    // Same ribbon as 유체화 (ghostTrailFx), in gold.
    let trail=goldenTrails.get(e.id);
    if(!reduced&&Math.hypot(e.vx||0,e.vy||0)>10){
      if(!trail){trail=[];goldenTrails.set(e.id,trail);}
      const last=trail[trail.length-1],gap=last?Math.hypot(e.x-last.x,e.y-last.y):Infinity;
      if(gap>110)trail.length=0;
      if(gap>=4)trail.push({x:e.x,y:e.y,t:time});
    }
    if(trail){
      while(trail.length&&time-trail[0].t>=ghostTrailFx.lifetime)trail.shift();
      // Outer glow (spread 1.4) spans the drawn body, so the ribbon is as wide as the enemy.
      if(trail.length)ghostTrailFx.draw(ctx,trail,time,-e.x,-e.y,enemySpriteExtent(enemyArtKey(e),e.r)/1.4,ghostTrailFx.goldLayers);
      else goldenTrails.delete(e.id);
    }
  }else if(e.variant==='shadow'){
    const hidden=e.hiddenLeft>0,n=reduced?2:hidden?6:4;
    const r=e.r;
    ctx.save();
    for(let i=0;i<n;i++){
      const age=reduced?.35+i*.28:(time/1050+i/n+seed*.01)%1;
      const side=i%2?1:-1,bend=Math.sin(i*2.5+seed);
      const x=side*r*(.28+age*.73),y=r*(.4-age*1.1);
      ctx.globalAlpha=(1-age)*(hidden?.88:.63);
      ctx.fillStyle=i%2?'#160e27':'#322240';
      ctx.beginPath();ctx.moveTo(side*r*.13,r*.46);
      ctx.bezierCurveTo(x-side*r*.1,r*.55,x+side*r*.8,y+r*.16,x+side*r*.38,y-r*.32);
      ctx.quadraticCurveTo(x+side*r*bend*.23,y+r*.2,side*r*.13,r*.46);ctx.fill();
      ctx.strokeStyle='#ad82d684';ctx.lineWidth=1.25;
      ctx.beginPath();ctx.moveTo(x,y+r*.15);
      ctx.quadraticCurveTo(x+side*r*.63,y+r*.17,x+side*r*.38,y-r*.32);ctx.stroke();
    }
    ctx.restore();
  }else if(e.big||e.variant==='big'){
    const r=e.r, moving=Math.hypot(e.vx||0,e.vy||0)>18;
    ctx.save();
    ctx.fillStyle='#061019a0';
    ctx.beginPath();ctx.ellipse(0,r*.62,r*1.08,r*.27,0,0,TAU);ctx.fill();
    for(let i=0;i<4;i++){
      const side=i%2?1:-1,age=reduced||!moving?.45:(time/620+i*.25+seed*.01)%1;
      const x=side*r*(.56+age*.66),y=r*(.59+i*.06+age*.12);
      ctx.globalAlpha=(1-age)*(moving?.72:.38);
      variantShard(ctx,x,y,2.5+age*2.4,2.2,'#8c979f','#cbd2d6');
    }
    ctx.restore();
  }
  return e.variant==='swift'&&ctx.getTransform?ctx.getTransform():null;
}
// Two faint copies drift apart and snap back behind the split variant's body, like cells dividing.
// 분열 개체's glowing seam, drawn in the body sprite's own frame (so it turns
// with the body) and masked to the sprite's opaque pixels.
let splitSeamBuffer=null;
function drawSplitSeam(ctx,e,key,x,y,width,height,frame=0,frames=1,time,reduced){
  const img=sprites[key];
  if(!img||img.complete===false||!(img.naturalWidth||img.width)||!ctx.getTransform)return;
  const sourceW=(img.naturalWidth||img.width)/frames,sourceH=img.naturalHeight||img.height;
  const scale=Math.min(width/sourceW,height/sourceH),fw=sourceW*scale,fh=sourceH*scale;
  x+=(width-fw)/2;y+=(height-fh)/2;
  const m=ctx.getTransform(),dpr=Math.max(1,Math.hypot(m.a,m.b));
  const w=Math.max(1,Math.ceil(fw*dpr)),h=Math.max(1,Math.ceil(fh*dpr));
  if(!splitSeamBuffer)splitSeamBuffer=document.createElement('canvas');
  if(splitSeamBuffer.width<w)splitSeamBuffer.width=w;
  if(splitSeamBuffer.height<h)splitSeamBuffer.height=h;
  const b=splitSeamBuffer.getContext('2d');
  if(!b)return;
  b.save();b.setTransform(1,0,0,1,0,0);b.clearRect(0,0,splitSeamBuffer.width,splitSeamBuffer.height);
  b.beginPath();b.rect(0,0,w,h);b.clip();
  b.scale(dpr,dpr);b.translate(fw/2,fh/2);
  const seed=variantSeed(e),r=Math.min(fw,fh)/2;
  const open=reduced?.5:.5+.5*Math.sin(time/260+seed);
  const pts=[];
  // The seam runs past both ends of the frame; the sprite mask below trims it to the body's own pixels.
  for(let k=0;k<=8;k++){const t=k/8;pts.push([((k%2?1:-1)*(1.5+open*1.5))+Math.sin(seed+k)*1.2,-fh/2-2+t*(fh+4)]);}
  const path=()=>{b.beginPath();pts.forEach((pt,k)=>k?b.lineTo(pt[0],pt[1]):b.moveTo(pt[0],pt[1]));b.stroke();};
  b.lineJoin='miter';b.lineCap='square';
  b.strokeStyle='#1d2c3d';b.lineWidth=4;path();
  b.strokeStyle='#bfe3ff';b.lineWidth=1.6+open;
  b.shadowColor='#8fd0ff';b.shadowBlur=reduced?0:(3+4*open)*dpr;path();
  b.shadowBlur=0;
  for(let k=0;k<(reduced?1:3);k++){
    const c=reduced?.5:(time/700+k/3+seed*.01)%1,side=k%2?1:-1;
    b.save();b.globalAlpha=Math.sin(c*Math.PI)*.9;
    variantShard(b,side*(3+c*r*.4),-r*.5+k*r*.45,2,3.7,'#7fc6ff','#e8f6ff');
    b.restore();
  }
  // Keep only what lies on the sprite's opaque pixels.
  b.setTransform(1,0,0,1,0,0);b.globalCompositeOperation='destination-in';b.imageSmoothingEnabled=false;
  b.drawImage(img,frame*sourceW,0,sourceW,sourceH,0,0,w,h);
  b.restore();
  ctx.drawImage(splitSeamBuffer,0,0,w,h,x,y,fw,fh);
}
function drawSplitHalves(ctx,e,key,x,y,w,h,frame,frames,time,reduced){
  const pulse=reduced?.4:Math.pow(.5+.5*Math.sin(time/370+variantSeed(e)),2);
  const gap=e.r*(.22+.47*pulse);
  ctx.save();ctx.globalAlpha*=.34+.25*pulse;
  spriteSilhouette(ctx,key,x-gap,y+gap*.18,w,h,'#67a9fa',frame,frames);
  spriteSilhouette(ctx,key,x+gap,y-gap*.18,w,h,'#aadcff',frame,frames);
  ctx.restore();
}
function drawSwiftGhosts(ctx,e,key,x,y,w,h,frame,frames,reduced,variantFrame){
  const sp=Math.hypot(e.vx||0,e.vy||0);
  if(reduced||sp<30||!variantFrame||!ctx.getTransform)return;
  const m=ctx.getTransform(),o=variantFrame,det=m.a*m.d-m.b*m.c;
  if(!det)return;
  const reach=Math.min(1.1,sp/175)*e.r*1.15;
  for(let k=3;k>=1;k--){
    const wx=-(e.vx/sp)*reach*k,wy=-(e.vy/sp)*reach*k;
    const sx=o.a*wx+o.c*wy,sy=o.b*wx+o.d*wy;
    const lx=(m.d*sx-m.c*sy)/det,ly=(-m.b*sx+m.a*sy)/det;
    ctx.save();ctx.globalAlpha*=.54/k;
    spriteSilhouette(ctx,key,x+lx,y+ly,w,h,k===1?'#e8fbff':'#9fdcff',frame,frames);
    ctx.restore();
  }
}
// Drawn over the body. Rift glitches use the sprite's rotated frame.
function drawVariantFront(ctx,e,drawn,time,reduced){
  paintPixelEffect(ctx,0,0,Math.max(e.r,drawn)*2+22,pixels=>paintVariantFront(pixels,e,drawn,time,reduced));
}
function paintVariantFront(ctx,e,drawn,time,reduced){
  const seed=variantSeed(e),r=Math.max(10,drawn*.85);
  switch(e.variant){
    case 'fire':
      // A few small pixel flames drift up around the body (it is not itself on fire).
      for(let i=0;i<(reduced?2:3);i++){
        const age=reduced?.35+i*.3:(time/900+i/3+seed*.013)%1;
        const a=seed*.7+i*2.3,x=Math.cos(a)*r*.75,y=r*(.35-age*1.3);
        paintProcessedEffect(ctx,'localFlame',x,y,Math.max(14,r*.75),time+i*90+seed*29,{reduced,alpha:.85*Math.sin(age*Math.PI)});
      }
      break;
    case 'frost':
      // Ice shards burst out from the centre at uneven angles, sizes and speeds.
      for(let i=0;i<(reduced?3:7);i++){
        const h1=Math.sin(seed*12.9+i*78.2)*43758.5453,rand=h1-Math.floor(h1);
        const h2=Math.sin(seed*3.1+i*19.7)*24634.6345,rand2=h2-Math.floor(h2);
        const life=900+rand2*900,age=reduced?.3+i*.2:((time+rand*life*3)/life)%1;
        const a=i*2.399+rand*1.4+Math.floor((time+rand*life*3)/life)*1.7,d=r*(.15+age*(1.05+rand2*.5));
        const h=2.6+rand*3.4;
        ctx.save();ctx.globalAlpha*=Math.min(1,(1-age)*1.6);
        ctx.translate(Math.cos(a)*d,Math.sin(a)*d);ctx.rotate(a+Math.PI/2);
        variantShard(ctx,0,0,h*.45,h,'#78bcebc9','#ecffff');
        ctx.restore();
      }
      break;
    case 'toxic':
      for(let i=0;i<(reduced?2:5);i++){
        const age=reduced?.4+i*.29:(time/1150+i/5+seed*.02)%1;
        const side=i%2?1:-1,x=side*r*(.52+.27*age),y=r*(.37-age*1.4)+Math.cos(i*2.8)*r*.22;
        const size=3.2+age*4.8;
        ctx.save();ctx.globalAlpha*=Math.sin(age*Math.PI);
        ctx.fillStyle='#5b2469ad';ctx.strokeStyle='#d68fed';ctx.lineWidth=1.2;
        ctx.beginPath();ctx.ellipse(x,y,size*.86,size,0,0,TAU);ctx.fill();ctx.stroke();
        ctx.strokeStyle='#f2c0fa';ctx.lineWidth=1.4;
        ctx.beginPath();ctx.arc(x,y,size*.57,Math.PI*1.03,Math.PI*1.55);ctx.stroke();
        ctx.restore();
      }
      break;
    case 'frenzy': {
      const hot=e.phase&&e.phase!=='hunt';
      const n=reduced?2:hot?5:3;
      ctx.save();ctx.lineJoin='miter';
      for(let i=0;i<n;i++){
        const age=reduced?.53:(time/(hot?430:760)+i/n+seed*.01)%1;
        const side=i%2?1:-1,x=side*r*(.45+age*.46),y=r*(-.58+i/n*1.25);
        const length=r*(hot?.85:.49)*(1-age*.48);
        ctx.globalAlpha=.21+.76*Math.sin(age*Math.PI);
        ctx.beginPath();ctx.moveTo(x,y);
        ctx.lineTo(x+side*length*.56,y-length*.36);
        ctx.lineTo(x+side*length*.27,y-length*.53);
        ctx.lineTo(x+side*length,y-length);
        ctx.strokeStyle='#922655';ctx.lineWidth=5;ctx.stroke();
        ctx.strokeStyle='#ff7ab5';ctx.lineWidth=2.1;ctx.stroke();
      }
      ctx.restore();
      break;
    }
    case 'shadow':
      if(e.hiddenLeft>0){
        ctx.save();ctx.strokeStyle='#dcc0ff';ctx.lineWidth=1.6;
        for(const side of [-1,1]){
          ctx.beginPath();ctx.moveTo(side*r*.11,-r*.1);
          ctx.lineTo(side*r*.32,-r*.18);ctx.stroke();
        }
        ctx.restore();
      }
      break;
    case 'rift': {
      const pulse=reduced?.45:.5+.5*Math.sin(time/135+seed);
      const build=e.riftTo?1:e.riftBuild||0;
      if(build>0&&!reduced){
        const tick=Math.floor(time/(150-100*build)),rnd=k=>{const v=Math.sin((tick*12.9898+k*78.233+seed*3.1)*43758.5453);return v-Math.floor(v);};
        ctx.save();
        for(let k=0;k<2+Math.round(build*7);k++){
          if(rnd(k)>.35+build*.6)continue;
          const y=(rnd(k+20)*2-1)*r*.95,w=r*(.5+rnd(k+40)*.9)*(.6+build*.6),x=(rnd(k+60)*2-1)*r*.5;
          ctx.globalAlpha=.3+.6*build;
          ctx.fillStyle=k%3===0?'#f0ffff':k%3===1?'#65f4fb':'#e46bf0';
          ctx.fillRect(x-w/2,y,w,1.5+build*2.5);
        }
        for(let k=0;k<Math.round(build*8);k++){
          ctx.globalAlpha=.5+.4*build;ctx.fillStyle=k%2?'#bfffff':'#d984f3';
          ctx.fillRect((rnd(k+80)*2-1)*r*1.1,(rnd(k+100)*2-1)*r*1.1,2+rnd(k+120)*3,2+rnd(k+140)*3);
        }
        ctx.restore();
      }
      ctx.save();ctx.globalAlpha*=.48+pulse*.34;
      ctx.strokeStyle='#d984f3';ctx.lineWidth=2;
      for(const side of [-1,1]){
        const x=side*r*(.76+pulse*.18),y=-side*r*.37;
        ctx.beginPath();ctx.moveTo(x-side*5,y-5);ctx.lineTo(x,y-5);
        ctx.lineTo(x,y);ctx.lineTo(x+side*5,y);ctx.stroke();
        ctx.strokeStyle='#65f4fb';
      }
      ctx.restore();
      break;
    }
    case 'golden':
      for(let i=0;i<(reduced?2:4);i++){
        const age=reduced?.5:(time/950+i/4+seed*.03)%1,a=seed+i*2.7;
        const x=Math.cos(a)*r*.94,y=Math.sin(a)*r*.85;
        const h=3+Math.sin(age*Math.PI)*4;
        ctx.save();ctx.globalAlpha*=Math.sin(age*Math.PI);
        variantShard(ctx,x,y,h*.49,h,'#ffcf56','#fff8c5');
        ctx.restore();
      }
      break;
    case 'shield': {
      const angle=e.shieldAngle??e.facing??0,half=Math.PI/4;
      const radius=Math.max(e.r,drawn*.8)+7,flash=!!e.blockFlash;
      ctx.save();ctx.rotate(angle);
      for(let i=0;i<3;i++){
        const a=-half+i*2*half/3,b=-half+(i+1)*2*half/3,gap=.024;
        ctx.beginPath();ctx.arc(0,0,radius+4,a+gap,b-gap);
        ctx.arc(0,0,radius-4,b-gap,a+gap,true);ctx.closePath();
        ctx.fillStyle=flash?'#ecfbff':i===1?'#658298':'#496477';ctx.fill();
        ctx.strokeStyle='#16222e';ctx.lineWidth=2;ctx.stroke();
        ctx.beginPath();ctx.arc(0,0,radius+3,a+gap*2,b-gap*2);
        ctx.strokeStyle=flash?'#ffffff':'#c9e3ed';ctx.lineWidth=1.8;ctx.stroke();
      }
      variantShard(ctx,radius,0,4.8,5.5,flash?'#ffffff':'#bf934b','#fff0b0');
      ctx.restore();
      break;
    }
    case 'swift': {
      const speed=Math.hypot(e.vx||0,e.vy||0);
      if(speed<30)break;
      const ux=e.vx/speed,uy=e.vy/speed;
      ctx.save();ctx.lineCap='round';ctx.strokeStyle='#bcefff';
      for(let i=0;i<3;i++){
        const age=reduced?.4:(time/265+i*.31)%1;
        const offset=(i-1)*r*.58,d=r*(.82+age*1.25),end=d+r*(1.54-i*.31);
        ctx.globalAlpha=(1-age)*.78;ctx.lineWidth=i===1?1.2:2.1;
        ctx.beginPath();ctx.moveTo(-ux*d-uy*offset,-uy*d+ux*offset);
        ctx.lineTo(-ux*end-uy*offset,-uy*end+ux*offset);ctx.stroke();
      }
      ctx.restore();
      break;
    }
    case 'gravity': {
      const n=reduced?2:5;
      ctx.save();
      for(let i=0;i<n;i++){
        const age=reduced?.45:(time/780+i/n+seed*.03)%1;
        const a=i*(TAU/n)+seed*.4+age*1.4,d=r*(1.3-age*1.15);
        ctx.globalAlpha=Math.sin(age*Math.PI)*.9;
        variantShard(ctx,Math.cos(a)*d,Math.sin(a)*d,2.2,3.4,'#4c1d95','#c4b5fd');
      }
      ctx.restore();
      break;
    }
    default:
  }
}

export {
  shotTint, paintEnemyWeapon, strokeEnemyBladeBounds, drawOrbitBladeBounds,
  paintSaintSword, paintSpinnerSword, SPINNER_BLADE, paintOrb,
  HAZARD_TINT, ELEMENT_TINT,
  drawPoisonBubble, drawShotVariantFx, WEAPON_VARIANT_GLOW, SHOT_ELEMENT_PALETTE,
  withProjectilePalette, withWeaponVariant, variantWeaponPainter, drawWeaponVariantFx,
  SHOT_COLORS, SPRITE_SCALE, SPRITE_SIZE, PENDULUM_BODY_LIFT, PENDULUM_SHEET_SCALE, enemySpriteExtent,
  FACED, UPRIGHT_ENEMIES, drawOrder, PROJECTILE_ART,
  drawPoisonFlask, drawPoisonFlaskBurst, drawProjectile, paintProjectile,
  enemyPose, enemyArtKey, SICKLER_HANDS, WALK_STEPS, enemyWalkFrame, enemySheetPose, shouldFlipUpright,
  VARIANT_FILTER, DRUM_COLORS, spitterTint, chargedSpitterFilter,
  enemyFragmentPalette, spriteFragmentPalette, variantSeed, variantShard,
  drawRiftPortal, drawVariantBack, drawSplitSeam, drawSplitHalves, drawSwiftGhosts,
  drawVariantFront, paintVariantFront,
};
