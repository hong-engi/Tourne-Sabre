import {effectArt} from './effectArt';
import { drawBlastFx, blastDurationMs } from './blastFx';
import {map} from './map';
import { drawBladeHitFlash } from './bladeHitFx';
import {XP_CLUSTER_ALT, getXpPickup} from './xpPickups';
import {ENEMY_NAMES} from './enemyNames';
import {LEVEL_UP_DURATION,drawLevelUpAura} from './levelUpEffect';
import {
  sprites, getPreparedSprite, sprite, spriteSilhouette,
  TAU, drawState, activeSwordEffects,
  renderEnemyById, seenShieldBreaks, knightFacing, addEffect, circle,
  HEALTH_COLOR, variantHealthColor, hasEnemyVariant,
  drawHealthFill, combinedDotDamage, drawVulnerableBar, drawHealthTicks, drawPlateBar, drawVariantHealthMark,
  paintPixelEffect, paintEffectArt, paintProcessedEffect,
} from './drawSprites';
import {
  withWeaponVariant, drawPoisonFlaskBurst, enemyFragmentPalette, spriteFragmentPalette,
} from './drawVariants';
import { HAZARD_IMPACT_START, drawResonanceRipple } from './drawHazards';
import { knightBodyKey, knightHurtPose, knightPose } from './drawActors';
const skillZoneFx=require('./skillZoneFx');
const {drawShieldShatter}=require('./shieldFx');
const {drawSlamMark,drawSkinKill}=require('./skinTraitFx');
const {ARMOR_MAP}=require('./metaTree');
const {AUGMENT_VALS,worldLimit}=require('./gameRules');
const {drawFieldTerrain}=require('./terrainArt');

const crystalHashCache = new Map();
const KILL_ORB_HEIGHT = 38;
const ORB_ART={chip:'xp-chip',gem:'xp-gem',super:'xp-cluster',elite:'xp-crown'};
const ORB_HEIGHT={chip:38,gem:44,super:50,elite:56};
// Level-up blast: a white flash, a filled storm-teal shockwave covering the
// whole 300px hit radius, and forked lightning — unlike the plain skill rings.
const NOVA_DURATION=700,NOVA_RADIUS=300;
function drawNova(ctx,x,y,t,seed){
  const ease=1-(1-t)*(1-t),r=NOVA_RADIUS*(.15+.85*ease),fade=1-t;
  ctx.save();
  if(t<.18){const f=1-t/.18;circle(ctx,x,y,60+90*(1-f),`rgba(255,255,255,${.85*f})`);}
  const glow=ctx.createRadialGradient(x,y,r*.55,x,y,r);
  glow.addColorStop(0,'rgba(141,216,207,0)');glow.addColorStop(1,`rgba(141,216,207,${.32*fade})`);
  circle(ctx,x,y,r,glow);
  circle(ctx,x,y,r,null,'#d8fff9',6*fade+1);
  circle(ctx,x,y,r*.72,null,`rgba(141,216,207,${.7*fade})`,2.5*fade+.5);
  if(t<.6){
    const f=1-t/.6;ctx.strokeStyle=`rgba(232,255,252,${f})`;ctx.lineWidth=2.5*f+.8;ctx.lineJoin='round';
    for(let i=0;i<8;i++){
      const a=seed+i/8*TAU,len=r*.95;ctx.beginPath();ctx.moveTo(x+Math.cos(a)*18,y+Math.sin(a)*18);
      for(let k=1;k<=5;k++){const d=len*k/5,j=k<5?Math.sin(seed*13+i*7+k*3.1)*.16:0;ctx.lineTo(x+Math.cos(a+j)*d,y+Math.sin(a+j)*d);}
      ctx.stroke();
    }
  }
  ctx.restore();
}
const AOE_ABSORB_MS=560,AOE_RELEASE_MS=620;
const mixRgb=(a,b,f)=>a.map((v,i)=>Math.round(v+(b[i]-v)*f)).join(',');
const AOE_ENEMY=[255,92,72],AOE_HERO=[127,232,255];
// 광역 흡수: the enemy's burst circle flashes, then collapses and flies into the
// knight while its color turns from enemy red to the player's ice blue.
function drawAoeAbsorb(ctx,x,y,tx,ty,r,t,seed,reduced){
  const hold=.28,f=t<hold?0:Math.min(1,(t-hold)/(1-hold)),pull=f*f*(3-2*f);
  const cx=x+(tx-x)*pull,cy=y+(ty-y)*pull,rad=Math.max(4,r*(1-pull)*(t<hold?1-.12*t/hold:1));
  const rgb=mixRgb(AOE_ENEMY,AOE_HERO,Math.min(1,t/.55));
  ctx.save();
  const fill=ctx.createRadialGradient(cx,cy,rad*.2,cx,cy,rad);
  fill.addColorStop(0,`rgba(${rgb},${.05+.25*pull})`);fill.addColorStop(1,`rgba(${rgb},${.28*(1-pull*.5)})`);
  circle(ctx,cx,cy,rad,fill);
  circle(ctx,cx,cy,rad,null,`rgba(${rgb},${.95})`,2.5+2*(1-pull));
  if(!reduced){
    ctx.lineCap='round';
    for(let i=0;i<12;i++){
      const a=seed+i/12*TAU,lag=(i%3)*.06,p=Math.max(0,Math.min(1,(t-hold*.6-lag)/(1-hold*.6-lag))),e=p*p;
      if(p<=0||p>=1)continue;
      const ox=x+Math.cos(a)*r,oy=y+Math.sin(a)*r,bend=Math.sin(p*Math.PI)*r*.35;
      const px=ox+(tx-ox)*e-Math.sin(a)*bend,py=oy+(ty-oy)*e+Math.cos(a)*bend;
      const qx=ox+(tx-ox)*Math.max(0,e-.18)-Math.sin(a)*bend*.8,qy=oy+(ty-oy)*Math.max(0,e-.18)+Math.cos(a)*bend*.8;
      ctx.strokeStyle=`rgba(${mixRgb(AOE_ENEMY,AOE_HERO,p)},${.9*(1-p*.4)})`;ctx.lineWidth=3*(1-p)+1;
      ctx.beginPath();ctx.moveTo(qx,qy);ctx.lineTo(px,py);ctx.stroke();
    }
  }
  if(t>.82){const k=(t-.82)/.18;circle(ctx,tx,ty,14+22*k,null,`rgba(220,250,255,${1-k})`,3*(1-k)+1);}
  ctx.restore();
}
// Release: high-resolution ice-blue energy dome burst at the exact hit radius.
function drawAoeRelease(ctx,x,y,r,elapsed,seed,reduced){
  drawBlastFx(ctx,'aoeRelease',x,y,r,elapsed/AOE_RELEASE_MS,seed,reduced);
}
const BETRAY_MS=520,GATE_MS=480;
// 투사체 아군화: the enemy shot flips from red to the player's ice blue with a
// flash, and an aim line runs back to the enemy that fired it.
function drawBetray(ctx,x,y,tx,ty,elapsed,seed,reduced){
  const t=elapsed/BETRAY_MS,fade=1-t,turn=Math.min(1,t/.35),rgb=mixRgb(AOE_ENEMY,AOE_HERO,turn);
  ctx.save();ctx.lineCap='round';
  if(t<.2){const k=1-t/.2;circle(ctx,x,y,10+14*(1-k),`rgba(255,255,255,${.9*k})`);}
  circle(ctx,x,y,26-12*turn,null,`rgba(${rgb},${fade})`,3*fade+1);
  if(!reduced)for(let i=0;i<6;i++){const a=seed+i/6*TAU,r0=12+20*turn,r1=r0+10*fade;ctx.strokeStyle=`rgba(${rgb},${fade})`;ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(x+Math.cos(a)*r0,y+Math.sin(a)*r0);ctx.lineTo(x+Math.cos(a)*r1,y+Math.sin(a)*r1);ctx.stroke();}
  const d=Math.hypot(tx-x,ty-y);
  if(d>1){
    const grow=Math.min(1,t/.3),ux=(tx-x)/d,uy=(ty-y)/d,ex=x+ux*d*grow,ey=y+uy*d*grow;
    ctx.setLineDash([10,8]);ctx.lineDashOffset=-elapsed*.08;
    ctx.strokeStyle=`rgba(${AOE_HERO.join(',')},${.85*fade})`;ctx.lineWidth=2.5;
    ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(ex,ey);ctx.stroke();ctx.setLineDash([]);
    if(grow>=1){
      const k=Math.min(1,(t-.3)/.2);
      circle(ctx,tx,ty,30-10*k,null,`rgba(${AOE_HERO.join(',')},${fade})`,2.5);
      for(let i=0;i<4;i++){const a=i*TAU/4+Math.PI/4;ctx.beginPath();ctx.moveTo(tx+Math.cos(a)*(14-4*k),ty+Math.sin(a)*(14-4*k));ctx.lineTo(tx+Math.cos(a)*(26-6*k),ty+Math.sin(a)*(26-6*k));ctx.stroke();}
    }
  }
  ctx.restore();
}
// 포탑 관문: a collapsing ring where the knight entered and an opening ring where it exits.
function drawTurretGate(ctx,x,y,tx,ty,elapsed,reduced,reach=56){
  const t=elapsed/GATE_MS,fade=1-t,hero=AOE_HERO.join(',');
  ctx.save();
  circle(ctx,x,y,reach*(1-t*.8),null,`rgba(${hero},${fade})`,4*fade+1);
  circle(ctx,x,y,30*(1-t),`rgba(${hero},${.25*fade})`);
  const k=Math.min(1,t/.4);
  if(t<.15)circle(ctx,tx,ty,28*(1+t*3),`rgba(255,255,255,${.8*(1-t/.15)})`);
  circle(ctx,tx,ty,20+50*k,null,`rgba(${hero},${fade})`,4*fade+1);
  if(!reduced){ctx.strokeStyle=`rgba(${hero},${.5*fade})`;ctx.lineWidth=2;ctx.setLineDash([6,10]);ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(tx,ty);ctx.stroke();ctx.setLineDash([]);}
  ctx.restore();
}
const AUGMENT_GEM_HEIGHT = KILL_ORB_HEIGHT * 2;

function drawAugmentGem(ctx, x, y, time, reduced, prismatic) {
  const bob = reduced ? 0 : Math.sin(time / 330) * 4;
  const pulse = reduced ? .5 : .5 + Math.sin(time / 260) * .5;
  const image = sprites.augmentGem;
  const height = AUGMENT_GEM_HEIGHT, width = height * (image.naturalWidth / image.naturalHeight || 1);
  ctx.save();
  ctx.fillStyle = '#080f1699';
  ctx.fillRect(x - width * .35, y + height / 2 + 3, width * .7, 3);
  const glow = ctx.createRadialGradient(x, y + bob, 6, x, y + bob, 60);
  glow.addColorStop(0, prismatic ? `hsla(${(time / 8) % 360}, 90%, 70%, ${.3 + pulse * .2})` : `rgba(240, 110, 220, ${.28 + pulse * .18})`);
  glow.addColorStop(1, 'rgba(160, 60, 200, 0)');
  ctx.fillStyle = glow;
  ctx.beginPath();ctx.arc(x, y + bob, 60, 0, TAU);ctx.fill();
  sprite(ctx, 'augmentGem', x - width / 2, y - height / 2 + bob, width, height);
  if (!reduced) {
    const a = Math.max(0, Math.sin(((time / 1100) % 1) * Math.PI));
    ctx.globalAlpha = a;
    ctx.fillStyle = '#fff';
    const sx = x + width * .24, sy = y - height * .36 + bob;
    ctx.fillRect(sx - 1.5, sy - 8, 3, 16);ctx.fillRect(sx - 8, sy - 1.5, 16, 3);
  }
  ctx.restore();
}

function crystal(ctx, x, y, value, time, reduced, seed, forcedKey, forcedHeight) {
  // Use the item ID to keep the sprite and animation stable between frames.
  let hash = crystalHashCache.get(seed);
  if (hash === undefined) {
    hash = 0;
    const str = String(seed);
    for (let i = 0; i < str.length; i++) hash = (hash * 31 + str.charCodeAt(i)) >>> 0;
    if (crystalHashCache.size >= 2048) crystalHashCache.clear();
    crystalHashCache.set(seed, hash);
  }
  const pickup = forcedKey ? {key: forcedKey, height: forcedHeight} : getXpPickup(value);
  const key = pickup.key === 'xp-cluster' && (hash & 1) ? XP_CLUSTER_ALT.key : pickup.key;
  const height = pickup.height;
  const image = sprites[key];
  const width = height * (image.naturalWidth / image.naturalHeight || 1);
  const phase = hash / 0xffffffff * TAU;
  const bob = reduced ? 0 : Math.sin(time / 350 + phase) * 4.5;
  ctx.fillStyle = '#080f1699';
  ctx.fillRect(x - width * .35, y + height / 2 + 3, width * .7, 3);
  sprite(ctx, key, x - width / 2, y - height / 2 + bob, width, height);
}
// 슈퍼하드·지옥은 바닥 위에 난이도 색조, 화면 가장자리 그늘, 떠오르는 불씨를 살짝 깐다(PvP·로비 제외).
const DIFFICULTY_MOOD = {
  'super-hard': {tint: '#2a120a3a', edge: '20,4,0', edgeAlpha: .42, embers: 14, emberColors: ['#ff8c3a', '#ffb54e', '#d9401f']},
  hell: {tint: '#3a050a4a', edge: '40,0,6', edgeAlpha: .62, embers: 26, emberColors: ['#ff4a2a', '#ff7048', '#c0181e', '#ffc09a'], beat: true},
};
// 로비 지옥과 같은 1.2초 두 번 뛰는 박동(0~1).
function heartbeat(time) {
  const t = (time % 1200) / 1200;
  return Math.max(0, 1 - Math.abs(t - .12) / .1) + .8 * Math.max(0, 1 - Math.abs(t - .4) / .1);
}
function drawDifficultyMood(ctx, width, height, camera, time, reduced, mood) {
  const pulse = mood.beat && !reduced ? heartbeat(time) : 0;
  const inner = Math.min(width, height) * .32, outer = Math.hypot(width, height) / 2;
  const edge = ctx.createRadialGradient(width / 2, height / 2, inner, width / 2, height / 2, outer);
  edge.addColorStop(0, `rgba(${mood.edge},0)`);
  edge.addColorStop(1, `rgba(${mood.edge},${Math.min(.85, mood.edgeAlpha + pulse * .12)})`);
  ctx.fillStyle = edge; ctx.fillRect(0, 0, width, height);
  // Embers drift slower than the floor (parallax) and rise with a small sway.
  for (let i = 0; i < mood.embers; i++) {
    const seed = (i * 2654435761) >>> 0;
    const speed = 18 + seed % 23, sway = (seed >> 5) % 9 + 4;
    const rise = reduced ? 0 : time / 1000 * speed;
    const span = height + 40;
    const x = ((seed % 1009) / 1009 * width - camera.x * .25 + (reduced ? 0 : Math.sin(time / 900 + i) * sway)) % width;
    const y = (((seed >> 8) % 997) / 997 * span - camera.y * .25 - rise) % span;
    const px = Math.round((x + width) % width), py = Math.round((y + span) % span) - 20;
    const fade = Math.min(1, py / (height * .35));
    if (fade <= 0) continue;
    const size = i % 5 === 0 ? 3 : 2;
    ctx.globalAlpha = fade * (.55 + (seed % 7) / 15);
    ctx.fillStyle = mood.emberColors[i % mood.emberColors.length];
    ctx.fillRect(px, py, size, size);
  }
  ctx.globalAlpha = 1;
}
function floor(ctx, width, height, camera, time, reduced, theme, difficulty) {
  const mood = camera.idle ? null : DIFFICULTY_MOOD[difficulty];
  ctx.fillStyle = '#111e24'; ctx.fillRect(0, 0, width, height);
  const left = camera.x - width / 2, top = camera.y - height / 2;
  const tileSize = 384;
  const terrain = drawFieldTerrain(ctx,camera,{width,height},theme);
  const preparedFloor = terrain ? null : getPreparedSprite(ctx, 'floor', tileSize, tileSize, '');
  if (preparedFloor) {
    ctx.imageSmoothingEnabled = false;
    for (let x = Math.floor(left / tileSize) * tileSize; x < left + width; x += tileSize) {
      for (let y = Math.floor(top / tileSize) * tileSize; y < top + height; y += tileSize) {
        ctx.drawImage(preparedFloor, Math.round(x - left), Math.round(y - top), tileSize, tileSize);
      }
    }
    ctx.imageSmoothingEnabled = true;
  }
  ctx.fillStyle = '#0b172342'; ctx.fillRect(0, 0, width, height);
  if (mood) { ctx.fillStyle = mood.tint; ctx.fillRect(0, 0, width, height); }
  // The actual soft map bounds live at +/- WORLD_LIMIT world units.
  const W = worldLimit(camera.mode);
  ctx.save(); ctx.translate(-left, -top);
  ctx.fillStyle = '#cf765c18';
  ctx.fillRect(-W-50, -W-50, 2*W+100, 50); ctx.fillRect(-W-50, W, 2*W+100, 50);
  ctx.fillRect(-W-50, -W, 50, 2*W); ctx.fillRect(W, -W, 50, 2*W);
  ctx.strokeStyle = '#d7937370'; ctx.setLineDash([8, 10]); ctx.strokeRect(-W, -W, 2*W, 2*W); ctx.setLineDash([]);
  ctx.restore();
  if (mood) drawDifficultyMood(ctx, width, height, camera, time, reduced, mood);
}
const CHEST_ART={gambler:'gamblerChest',mystery:'mysteryBox',vending:'vendingMachine'};
const chestArt=orb=>CHEST_ART[orb.vending?'vending':orb.mystery?'mystery':'gambler'];
function bossEncounterId(e){
  return e.type==='gatekeeper'&&e.pairId?[e.id,e.pairId].sort().join(':'):e.id;
}

function drawBossIntro(ctx,size,time,reduced){
  if(!drawState.bossIntro)return;
  const age=time-drawState.bossIntro.at;
  if(age<0||age>2200)return;
  const alpha=Math.min(1,reduced?1:age/150,(2200-age)/440);
  const w=Math.min(460,size.width-36),x=(size.width-w)/2,y=Math.min(size.height*.31,168);
  const back=ctx.createLinearGradient(x,0,x+w,0);
  back.addColorStop(0,'#14162400');back.addColorStop(.16,'#181722f2');
  back.addColorStop(.84,'#181722f2');back.addColorStop(1,'#14162400');
  ctx.save();ctx.globalAlpha=alpha;
  ctx.fillStyle=back;ctx.fillRect(x,y,w,66);
  ctx.fillStyle='#e7ab72';ctx.fillRect(x+w*.23,y,w*.54,1.5);ctx.fillRect(x+w*.23,y+65,w*.54,1.5);
  ctx.textAlign='center';ctx.fillStyle='#f1ac81';ctx.font='700 12px system-ui, sans-serif';
  ctx.fillText('보스 등장',size.width/2,y+21);
  ctx.fillStyle='#fff1db';ctx.font=`800 ${size.width<440?22:28}px system-ui, sans-serif`;
  ctx.fillText(drawState.bossIntro.name,size.width/2,y+50,w-24);
  ctx.restore();
}

const finePointer = typeof window !== 'undefined' && window.matchMedia?.('(pointer: fine)');

function drawGoldenPointers(ctx,size,me,zoom,time,reduced,pointerScale){
  const cx=size.width/2,cy=size.height/2,pad=pointerScale>1?28*pointerScale:26;
  for(let i=0;i<drawState.renderEnemies.length;i++){
    const e=drawState.renderEnemies[i];
    if(e.variant!=='golden'||!(e.hp>0))continue;
    const dx=(e.x-me.pos.x)*zoom,dy=(e.y-me.pos.y)*zoom;
    if(Math.abs(dx)<cx+e.r*zoom&&Math.abs(dy)<cy+e.r*zoom)continue;
    const k=Math.min((cx-pad)/(Math.abs(dx)||1),(cy-pad)/(Math.abs(dy)||1));
    const px=cx+dx*k,py=cy+dy*k,ang=Math.atan2(dy,dx),pulse=reduced?1:1+.12*Math.sin(time/140);
    ctx.save();ctx.translate(px,py);ctx.scale(pointerScale,pointerScale);
    ctx.save();ctx.rotate(ang);ctx.scale(pulse,pulse);
    ctx.beginPath();ctx.moveTo(23,0);ctx.lineTo(9,-9);ctx.lineTo(9,9);ctx.closePath();
    ctx.fillStyle='#ffd84a';ctx.strokeStyle='#5a3d00';ctx.lineWidth=2;ctx.stroke();ctx.fill();
    ctx.restore();
    ctx.beginPath();ctx.arc(0,0,12,0,Math.PI*2);ctx.fillStyle='#2a1c04dd';ctx.fill();
    ctx.lineWidth=2;ctx.strokeStyle='#ffd84a';ctx.stroke();
    ctx.beginPath();ctx.arc(0,0,6.5,0,Math.PI*2);ctx.fillStyle='#ffe98a';ctx.fill();
    ctx.fillStyle='#b8860b';ctx.font='bold 9px system-ui, sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText('$',0,.5);
    ctx.restore();
  }
}
// 화면 밖 증강 보석·상자·필드 이벤트(제단 등)를 가장자리 화살표 배지로 가리킨다(황금 적 화살표와 같은 꼴).
const POINTER_STYLE={
  augment:{ring:'#c9a2ff',dark:'#1d1030dd',arrow:'#c9a2ff',edge:'#3a1d5e'},
  prismatic:{ring:'#9ff3ff',dark:'#0b2430dd',arrow:'#9ff3ff',edge:'#1d4a5a'},
  chest:{ring:'#f0c36a',dark:'#2a1a06dd',arrow:'#f0c36a',edge:'#5a3d00'},
  blood:{ring:'#ff8f7d',dark:'#300c0add',arrow:'#ff8f7d',edge:'#5e1a12'},
  event:{ring:'#92e4d3',dark:'#0b2622dd',arrow:'#92e4d3',edge:'#1d4f47'},
};
function pointerIcon(ctx,kind){
  if(kind==='augment'||kind==='prismatic'){
    ctx.beginPath();ctx.moveTo(0,-7);ctx.lineTo(6,0);ctx.lineTo(0,7);ctx.lineTo(-6,0);ctx.closePath();
    ctx.fillStyle=kind==='prismatic'?'#e0fbff':'#e6d2ff';ctx.fill();
    ctx.fillStyle=kind==='prismatic'?'#5fc8e0':'#8b5cf6';ctx.fillRect(-1,-4,2,8);
  }else if(kind==='chest'){
    ctx.fillStyle='#8a5a1c';ctx.fillRect(-7,-5,14,11);
    ctx.fillStyle='#f0c36a';ctx.fillRect(-7,-1,14,2);ctx.fillRect(-1,-1,2,4);
  }else{
    ctx.fillStyle=kind==='blood'?'#ffd2c9':'#d9fff6';
    ctx.fillRect(-1.5,-7,3,9);ctx.fillRect(-1.5,4,3,3);
  }
}
function drawEdgePointer(ctx,size,dx,dy,kind,time,reduced,pointerScale){
  const cx=size.width/2,cy=size.height/2,pad=pointerScale>1?28*pointerScale:26;
  const k=Math.min((cx-pad)/(Math.abs(dx)||1),(cy-pad)/(Math.abs(dy)||1));
  const px=cx+dx*k,py=cy+dy*k,ang=Math.atan2(dy,dx),pulse=reduced?1:1+.1*Math.sin(time/160);
  const st=POINTER_STYLE[kind];
  ctx.save();ctx.translate(px,py);ctx.scale(pointerScale,pointerScale);
  ctx.save();ctx.rotate(ang);ctx.scale(pulse,pulse);
  ctx.beginPath();ctx.moveTo(23,0);ctx.lineTo(9,-9);ctx.lineTo(9,9);ctx.closePath();
  ctx.fillStyle=st.arrow;ctx.strokeStyle=st.edge;ctx.lineWidth=2;ctx.stroke();ctx.fill();
  ctx.restore();
  ctx.beginPath();ctx.arc(0,0,12,0,Math.PI*2);ctx.fillStyle=st.dark;ctx.fill();
  ctx.lineWidth=2;ctx.strokeStyle=st.ring;ctx.stroke();
  pointerIcon(ctx,kind);
  ctx.restore();
}
function drawPickupPointers(ctx,size,me,zoom,time,reduced,pointerScale){
  if(!me||!me.pos||me.lobby)return;
  const cx=size.width/2,cy=size.height/2;
  const offscreen=(x,y,r)=>{
    const dx=(x-me.pos.x)*zoom,dy=(y-me.pos.y)*zoom;
    return Math.abs(dx)<cx+r*zoom&&Math.abs(dy)<cy+r*zoom?null:[dx,dy];
  };
  const orbs=map.orbs||[];
  for(let i=0;i<orbs.length;i++){
    const o=orbs[i];
    if(o.kind!=='augment'&&o.kind!=='chest')continue;
    const d=offscreen(o.x,o.y,o.r||22);
    if(d)drawEdgePointer(ctx,size,d[0],d[1],o.kind==='chest'?'chest':o.prismatic?'prismatic':'augment',time,reduced,pointerScale);
  }
  const ev=map.fieldEvent;
  if(ev&&Number.isFinite(ev.x)&&Number.isFinite(ev.y)){
    const d=offscreen(ev.x,ev.y,ev.r||40);
    if(d)drawEdgePointer(ctx,size,d[0],d[1],ev.kind==='blood'?'blood':'event',time,reduced,pointerScale);
  }
}
// 체력이 30% 아래로 내려가면 화면 가장자리가 붉게 뛴다(낮을수록 진하게).
const LOW_HEALTH_FRACTION=.3;
function drawLowHealthEdge(ctx,size,me,time,reduced){
  if(!me||me.lobby||!(me.hp>0)||!(me.hpmax>0))return;
  const frac=me.hp/me.hpmax;
  if(frac>=LOW_HEALTH_FRACTION)return;
  const severity=1-frac/LOW_HEALTH_FRACTION;
  const pulse=reduced?.5:heartbeat(time);
  const w=size.width,h=size.height;
  const inner=Math.min(w,h)*(.42-.1*severity),outer=Math.hypot(w,h)/2;
  const edge=ctx.createRadialGradient(w/2,h/2,inner,w/2,h/2,outer);
  edge.addColorStop(0,'rgba(190,20,20,0)');
  edge.addColorStop(1,`rgba(190,20,20,${(.28+.3*severity+.14*pulse).toFixed(3)})`);
  ctx.save();ctx.fillStyle=edge;ctx.fillRect(0,0,w,h);ctx.restore();
}
function drawBlitzBadge(ctx,cx,cy,blitz,time,reduced){
  if(!blitz||!(blitz.remainMs>0))return;
  const text=`속전속결 ${(blitz.remainMs/1000).toFixed(1)}s`;
  const urgent=blitz.remainMs<5000;
  const pulse=!reduced&&urgent?0.75+0.25*Math.sin(time/120):1;
  ctx.save();
  ctx.font='700 12px Galmuri11, system-ui, sans-serif';
  const tw=ctx.measureText(text).width;
  const bw=Math.max(108,tw+18),bh=22,bx=cx-bw/2,by=cy-bh/2;
  ctx.globalAlpha=pulse;
  ctx.fillStyle='rgba(10, 18, 26, 0.86)';
  ctx.fillRect(bx,by,bw,bh);
  ctx.strokeStyle='#ffd43b';
  ctx.lineWidth=1.5;
  ctx.strokeRect(bx,by,bw,bh);
  ctx.textAlign='center';
  ctx.textBaseline='middle';
  ctx.fillStyle='#ffd43b';
  ctx.shadowColor='#050b10';
  ctx.shadowBlur=4;
  ctx.fillText(text,cx,cy+0.5);
  ctx.restore();
}
function bossBar(ctx,size,me,zoom,time,reduced,pointerScale){
  const statusTime=map.enemyMotion.stampAt(time)??map.serverNow();
  const boss=drawState.renderEnemies.find(e=>e.tier==='boss'&&e.hp>0&&!(e.spawnUntil>statusTime));
  const blitz=map.blitzTimer;
  const y=(size.width<640||size.height<520)?74:86;
  if(!boss){
    if(blitz&&blitz.remainMs>0)drawBlitzBadge(ctx,size.width/2,y,blitz,time,reduced);
    return;
  }
  // 문지기 한 쌍과 1+1 쌍둥이 보스는 체력바 하나를 함께 쓴다.
  const paired=!!boss.pairId;
  const group=drawState.renderEnemies.filter(e=>e.hp>0&&(e.id===boss.id||(paired&&e.id===boss.pairId)));
  const health=group.reduce((n,e)=>n+e.hp,0),maximum=boss.hpmax*(paired?2:1);
  const plate=group.reduce((n,e)=>n+(e.plate||0),0),plateMax=group.reduce((n,e)=>n+(e.platemax||0),0)*(paired&&group.length<2?2:1);
  let w=Math.min(520,size.width-48),x=(size.width-w)/2;
  // Keep clear of the top-right minimap: on narrow screens centre the bar in
  // the space left of it instead.
  const reserve=(size.width<=410||size.height<=430||size.width<640)?132:172;
  if(x+w>size.width-reserve){const room=size.width-reserve-24;w=Math.max(120,Math.min(w,room));x=24+(room-w)/2;}
  const bossVuln=boss.armor>1||boss.debuffs?.vulnerable>statusTime;
  const isVariant=group.some(hasEnemyVariant);
  if(isVariant){x+=22;w-=22;}
  ctx.save();ctx.fillStyle='#071018cc';ctx.fillRect(x-4,y-4,w+8,16);
  ctx.fillStyle='#3a1a18';ctx.fillRect(x,y,w,8);
  drawHealthFill(ctx,`boss:${boss.id}`,x,y,w,8,health,maximum,isVariant?variantHealthColor(group.find(hasEnemyVariant)):HEALTH_COLOR,time,reduced,combinedDotDamage(group));
  drawHealthTicks(ctx,x,y,w,8,10,5);
  if(bossVuln)drawVulnerableBar(ctx,x,y,w,8,time,reduced);
  if(plate>0&&plateMax)drawPlateBar(ctx,x,y+9,w,3,plate,plateMax);
  if(isVariant)drawVariantHealthMark(ctx,x-6,y+4,group.find(hasEnemyVariant));
  ctx.font='600 13px system-ui, sans-serif';ctx.textAlign='center';ctx.fillStyle='#f3e2c8';ctx.shadowColor='#050b10';ctx.shadowBlur=4;
  ctx.fillText(ENEMY_NAMES[boss.type]||boss.type,x+w/2-(isVariant?11:0),y-8);
  if(blitz&&blitz.remainMs>0){
    const badgeW=116;
    if(x+w+12+badgeW<=size.width-reserve)drawBlitzBadge(ctx,x+w+12+badgeW/2,y+4,blitz,time,reduced);
    else drawBlitzBadge(ctx,x+w-badgeW/2,y+24,blitz,time,reduced);
  }
  if(me&&me.pos){
    const dx=(boss.x-me.pos.x)*zoom,dy=(boss.y-me.pos.y)*zoom;
    const sx=size.width/2+dx,sy=size.height/2+dy,pad=38;
    if(sx<0||sx>size.width||sy<0||sy>size.height){
      const a=Math.atan2(dy,dx);
      const tx=Math.max(pad,Math.min(size.width-pad,size.width/2+dx));
      const ty=Math.max(pad,Math.min(size.height-pad,size.height/2+dy));
      ctx.save();ctx.translate(tx,ty);ctx.rotate(a);ctx.scale(pointerScale,pointerScale);
      ctx.fillStyle='#e8735a';ctx.strokeStyle='#fff2d8';ctx.lineWidth=2;
      ctx.beginPath();ctx.moveTo(14,0);ctx.lineTo(-8,-9);ctx.lineTo(-4,0);ctx.lineTo(-8,9);ctx.closePath();ctx.fill();ctx.stroke();
      ctx.restore();
    }
  }
  ctx.restore();
}
const EXHAUST_FX_MS=700;
const BLADE_CONTACT_MS=480;
const BLADE_CONTACT_FLASH_MS=270;
const BLADE_CONTACT_FLASH_FADE_MS=150;
const KILL_BURST_MS=520;
const KILL_FRAGMENT_LENGTHS=[11,3,6,4,8,3.5,5,9,4.5];
function drawKillBurst(ctx,fx,x,y,elapsed,reduced){
  const progress=elapsed/KILL_BURST_MS;
  const radius=Math.max(17,Math.min(48,fx.enemyBody?.r||17));
  const scale=.8+radius/70;
  const angle=fx.bladeContact?.angle??(fx.nx||fx.ny?Math.atan2(fx.ny,fx.nx):fx.seed);
  const count=reduced?4:KILL_FRAGMENT_LENGTHS.length;
  if(!fx.fragmentColors){
    const palette=enemyFragmentPalette(fx.enemyBody,fx.born,reduced);
    if(palette.length)fx.fragmentColors=KILL_FRAGMENT_LENGTHS.map(()=>palette[Math.floor(Math.random()*palette.length)]);
  }
  ctx.save();
  ctx.translate(x,y);
  ctx.rotate(angle);
  ctx.scale(scale,scale);
  const flash=Math.max(0,1-elapsed/(reduced?240:165));
  if(flash>0){
    ctx.save();
    ctx.globalAlpha=flash*(reduced?.55:1);
    ctx.fillStyle='#30233e';
    ctx.strokeStyle='#30233e';
    ctx.lineWidth=5;
    ctx.lineJoin='round';
    ctx.beginPath();
    ctx.moveTo(-47,13);ctx.lineTo(-19,-5);ctx.lineTo(-13,-27);ctx.lineTo(2,-12);
    ctx.lineTo(45,-20);ctx.lineTo(22,4);ctx.lineTo(28,19);ctx.lineTo(5,12);
    ctx.lineTo(-18,26);ctx.lineTo(-14,10);ctx.closePath();
    ctx.stroke();
    ctx.fill();
    ctx.fillStyle='#fff0ce';
    ctx.beginPath();
    ctx.moveTo(-41,11);ctx.lineTo(-7,-3);ctx.lineTo(-14,-19);ctx.lineTo(3,-9);
    ctx.lineTo(39,-16);ctx.lineTo(11,4);ctx.lineTo(16,13);ctx.lineTo(0,8);
    ctx.lineTo(-21,20);ctx.lineTo(-11,6);ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
  const spread=reduced?33:16+40*(1-(1-progress)**3);
  ctx.globalAlpha=Math.min(1,1.65*(1-progress));
  ctx.lineWidth=1.5;
  ctx.lineJoin='round';
  ctx.strokeStyle='#f2e5cd';
  for(let i=0;i<count;i++){
    const heading=i*TAU/count+Math.sin(fx.seed+i*7)*.15;
    const distance=spread*(.8+(i%3)*.14);
    const sizeVariation=1+.14*Math.cos(fx.seed+i*4.7);
    const length=KILL_FRAGMENT_LENGTHS[i]*sizeVariation*(1-.45*progress);
    const halfWidth=length*.45;
    ctx.save();
    ctx.translate(Math.cos(heading)*distance,Math.sin(heading)*distance);
    ctx.rotate(heading);
    ctx.fillStyle=fx.fragmentColors?.[i]||(i%2?'#9fd8ff':'#e8f8ff');
    ctx.beginPath();
    ctx.moveTo(-length,-halfWidth*.5);ctx.lineTo(length*.15,-halfWidth);
    ctx.lineTo(length,0);ctx.lineTo(-length*.3,halfWidth);
    ctx.closePath();
    ctx.stroke();
    ctx.fill();
    ctx.restore();
  }
  ctx.restore();
}
function drawHitContact(ctx,fx,camera,width,height,elapsed,reduced,foreground,player){
  const hurt=fx.type==='hurt',contact=fx.bladeContact;
  const target=hurt?null:renderEnemyById.get(fx.targetId);
  const boss=(fx.enemyBody?.tier??target?.tier)==='boss';
  const drawShards=foreground===boss;
  const drawFlash=foreground&&fx.type!=='kill'&&(reduced||elapsed<BLADE_CONTACT_FLASH_MS);
  if(!drawShards&&!drawFlash)return;
  if(fx.contactX==null){
    fx.contactX=(target?.x??fx.x)+(contact?.x??0);
    fx.contactY=(target?.y??fx.y)+(contact?.y??0);
  }
  const age=elapsed/BLADE_CONTACT_MS;
  const scale=hurt ? (foreground ? .7 : 1)/1.3 : fx.superCrit?1.4:fx.crit?1.2:1;
  const x=width/2+fx.contactX-camera.x,y=height/2+fx.contactY-camera.y;
  paintPixelEffect(ctx,x,y,90*scale,pixels=>{
    if(contact)pixels.rotate(contact.angle);
    pixels.scale(scale,scale);
    drawHitContactShapes(pixels,fx,{age,elapsed,reduced,hurt,target,boss,drawShards,drawFlash,player});
  });
}
function drawHitContactShapes(ctx,fx,{age,elapsed,reduced,hurt,target,boss,drawShards,drawFlash,player}){
  ctx.save();
  ctx.strokeStyle='#343434';
  ctx.lineJoin='round';
  if(drawFlash){
    ctx.globalAlpha=reduced?Math.min(1,(1-age)*2):Math.min(1,(BLADE_CONTACT_FLASH_MS-elapsed)/BLADE_CONTACT_FLASH_FADE_MS);
    const bladeHit=!hurt&&fx.type!=='shield';
    drawBladeHitFlash(ctx,{hit:bladeHit?activeSwordEffects().hit:null,critical:bladeHit&&!!fx.crit,
      progress:Math.min(1,elapsed/BLADE_CONTACT_FLASH_MS),reduced,seed:fx.born||0});
  }
  if(!drawShards){ctx.restore();return;}
  const spread=reduced?.45:1-(1-age)**2;
  const count=hurt?(reduced?2:4):reduced||fx.type==='shield'?3:5;
  if(!fx.hitFragmentColors){
    const facing=hurt&&player?(knightFacing.get(player.skills||player)||'down'):'down';
    const pose=hurt&&(knightHurtPose(facing,0,reduced)||knightPose(facing,fx.born,false));
    if(pose)pose.key=knightBodyKey(pose.key,drawState.activeArmorId);
    const palette=pose?spriteFragmentPalette(pose):enemyFragmentPalette(fx.enemyBody||target,fx.born,reduced);
    if(palette.length)fx.hitFragmentColors=Array.from({length:5},()=>palette[Math.floor(Math.random()*palette.length)]);
  }
  ctx.globalAlpha=Math.min(1,(1-age)*1.6);
  if(boss)ctx.strokeStyle='#e4e4e4';
  ctx.lineWidth=3;
  for(let i=0;i<count;i++){
    const heading=hurt?(i%2)*Math.PI+(i<2?-.32:.36)
      :(i-(count-1)/2)*(count===3?.72:.47)+Math.sin(fx.seed+i*5)*.12;
    const distance=hurt?24+32*spread:17+(36+i%3*8)*spread;
    const length=i%2?7:10,halfWidth=i%2?4:5;
    ctx.save();
    ctx.translate(distance*Math.cos(heading),distance*Math.sin(heading));
    ctx.rotate(heading+(reduced?0:age*.6));
    ctx.fillStyle=fx.hitFragmentColors?.[i]??(i%2?'#bdbdbd':'#f4f4f4');
    ctx.beginPath();
    ctx.moveTo(-length,-halfWidth*.4);ctx.lineTo(0,-halfWidth);
    ctx.lineTo(length,0);ctx.lineTo(-2,halfWidth);
    ctx.closePath();ctx.stroke();ctx.fill();
    ctx.restore();
  }
  ctx.restore();
}
function drawHitContacts(ctx,camera,width,height,time,reduced,foreground,player){
  for(const fx of drawState.effects){
    const elapsed=Math.max(0,time-fx.born);
    if(elapsed>=BLADE_CONTACT_MS)continue;
    if((fx.type==='hurt'&&!fx.noImpact)||(fx.bladeContact&&(fx.type==='targetHit'||fx.type==='shield'||((fx.type==='impact'||fx.type==='kill')&&fx.damage>0)))){
      drawHitContact(ctx,fx,camera,width,height,elapsed,reduced,foreground,player);
    }
  }
}
function drawAugmentTransfer(ctx,key,fx,x,y,camera,width,height,elapsed,reduced){
  if(!Number.isFinite(fx.fromX)||!Number.isFinite(fx.fromY))return false;
  const fromX=width/2+fx.fromX-camera.x,fromY=height/2+fx.fromY-camera.y;
  const dx=x-fromX,dy=y-fromY,angle=Math.atan2(dy,dx),length=Math.hypot(dx,dy);
  if(key==='art397'){
    const progress=reduced?1:Math.min(1,elapsed/190);
    return paintProcessedEffect(ctx,key,fromX+dx*progress,fromY+dy*progress,42,elapsed,{reduced,angle,height:31});
  }
  return paintProcessedEffect(ctx,key,fromX+dx/2,fromY+dy/2,length,elapsed,
    {reduced,angle,height:Math.max(18,Math.min(54,length*.25))});
}
const GROUND_SLAM_MS=500,GROUND_SLAM_CRACK_MS=220;
function drawGroundSlam(ctx,fx,x,y,elapsed,reduced,palette){
  const sheet=sprites.groundSlam,cell=sheet.naturalHeight;
  if(!cell)return;
  const fade=1-elapsed/GROUND_SLAM_MS;
  const frames=sheet.naturalWidth/cell;
  const lastCrackFrame=frames-3;
  const crackProgress=reduced?1:Math.min(1,elapsed/GROUND_SLAM_CRACK_MS);
  const crackFrame=2+Math.floor(crackProgress*lastCrackFrame);
  const radius=fx.r||260;
  const {body,edge,spark,solid}=palette;
  const layer=(column,r,color,alpha,offsetY=0)=>{
    ctx.globalAlpha=alpha;
    spriteSilhouette(ctx,'groundSlam',x-r,y-r+offsetY,r*2,r*2,color,column,frames);
  };
  ctx.save();
  if(solid){
    const lip=2*radius/cell;
    layer(0,radius+lip,edge,1);
    layer(0,radius,body,1);
    // The black fissure covers the offset copy, exposing its gold lower edge.
    layer(crackFrame,radius,edge,1,lip);
    layer(crackFrame,radius,body,1);
    ctx.restore();
    return;
  }
  layer(0,radius,body,.12*fade);
  layer(1,radius,edge,.55*fade);
  layer(crackFrame,radius,body,(reduced?.55:1)*fade);
  if(palette.mark)drawSlamMark(ctx,palette.mark,x,y,radius,elapsed/GROUND_SLAM_MS,fade,reduced,fx.seed);
  if(!reduced){
    const drift=elapsed/GROUND_SLAM_MS;
    for(let i=0;i<9;i++){
      const angle=fx.seed+i*2.4;
      const travel=radius*(.14+(i%4)*.12)*Math.sqrt(drift);
      ctx.globalAlpha=fade*(.62+i%3*.12);
      ctx.fillStyle=i%3===0?spark:edge;
      const px=x+Math.cos(angle)*travel,py=y+Math.sin(angle)*travel-drift*16;
      ctx.fillRect(px,py,i%3===0?2:4,2);
    }
  }
  ctx.restore();
}
function drawSolidGroundSlams(ctx,camera,{width,height},time,reduced,palette){
  if(!palette.solid)return;
  for(const fx of drawState.effects){
    if(fx.type!=='slam')continue;
    const elapsed=Math.max(0,time-fx.born);
    if(elapsed<GROUND_SLAM_MS){
      drawGroundSlam(ctx,fx,width/2+fx.x-camera.x,height/2+fx.y-camera.y,elapsed,reduced,palette);
    }
  }
}
const AUGMENT_HIT_SHEETS={
  eraOfCross:['art505',76],
  billiardKnockback:['art507',66],
  perfectFinale:['art509',72],
  oneStrikeKill:['art510',72],
  bladeSlide:['art511',62],
  sanctuaryFence:['art513',65],
  frozenGarden:['frozenGardenRelease',64],
  triBladeFormation:['triBladeHit',72],
  colossusDescent:['colossusContact',76],
  hammerThrow:['hammerImpact',70],
  contactCounterBlade:['art416',72],
  delayStamp:['art410',84],
  exhaustResonanceBreak:['art381',92],
};
function feedback(ctx,camera,width,height,time,reduced,slamPalette){
  drawState.effects=drawState.effects.filter(fx=>time-fx.born<(fx.type==='levelUp'?LEVEL_UP_DURATION:1000));
  if(drawState.effects.length)paintPixelEffect(ctx,0,0,Math.max(width,height),pixels=>drawFeedback(pixels,camera,width,height,time,reduced,slamPalette));
}
const BOMBER_BLAST_KINDS = new Set(['bomber', 'mega', 'fire', 'frost', 'toxic', 'rift']);
const BLAST_VARIANT_FILTER = {
  fire: 'saturate(1.4) hue-rotate(-14deg) brightness(1.08)',
  frost: 'saturate(1.35) hue-rotate(172deg) brightness(1.25)',
  toxic: 'saturate(1.65) hue-rotate(78deg) brightness(1.08)',
  rift: 'saturate(1.6) hue-rotate(248deg) brightness(1.12)',
};
function drawMonsterBlast(ctx,fx,x,y,elapsed,reduced){
  const dedicated=fx.art==='balloonBomb'&&sprites.balloonBomb?.naturalWidth>0;
  const r=fx.r||115;
  if(dedicated){
    const spec=effectArt.balloonBomb;
    const impact=1;
    const duration=spec.duration*(spec.frames-impact)/spec.frames;
    if(elapsed>=duration)return;
    const frame=impact+(reduced?0:Math.floor(elapsed/spec.duration*spec.frames));
    const alpha=Math.max(0,1-elapsed/duration);
    ctx.save();
    ctx.globalAlpha*=alpha;
    withWeaponVariant(ctx,fx.kind,()=>paintProcessedEffect(ctx,'balloonBomb',x,y,r*2.24,elapsed,{frame,reduced}),false);
    ctx.restore();
    return;
  }
  const duration=blastDurationMs(fx.kind);
  if(elapsed>=duration)return;
  const progress=elapsed/duration;
  const isBomberFamily=!fx.kind||BOMBER_BLAST_KINDS.has(fx.kind);
  const spec=effectArt.bombExplosion;
  const impact=HAZARD_IMPACT_START.bombExplosion;
  const spriteDuration=spec.duration*(spec.frames-impact)/spec.frames;
  const paintSprite=isBomberFamily&&elapsed<spriteDuration?maxSize=>{
    const frame=impact+(reduced?0:Math.floor(elapsed/spec.duration*spec.frames));
    const filter=BLAST_VARIANT_FILTER[fx.kind];
    if(filter){
      ctx.save();
      ctx.filter=filter;
      paintProcessedEffect(ctx,'bombExplosion',x,y,maxSize,elapsed,{frame,reduced});
      ctx.restore();
    }else{
      withWeaponVariant(ctx,fx.kind,()=>paintProcessedEffect(ctx,'bombExplosion',x,y,maxSize,elapsed,{frame,reduced}),false);
    }
  }:null;
  drawBlastFx(ctx,fx.kind||'bomber',x,y,r,progress,fx.seed||0,reduced,{color:fx.color,paintSprite});
  if(fx.kind==='toxic'&&!reduced){
    ctx.save();
    ctx.globalAlpha*=Math.max(0,1-progress);
    ctx.translate(x,y);drawPoisonFlaskBurst(ctx,progress,r);
    ctx.restore();
  }
}
const HEAL_FX_MS=620;
function resolveHealAnchor(fx){
  if(fx.targetId!=null){
    if(drawState.playerAnchor?.id===fx.targetId&&drawState.playerAnchor.pos)return drawState.playerAnchor.pos;
    for(let i=0;i<(drawState.renderPlayers?.length||0);i++){
      const p=drawState.renderPlayers[i];
      if(p._id===fx.targetId&&Number.isFinite(p.x))return p;
    }
  }
  if(drawState.playerAnchor?.pos)return drawState.playerAnchor.pos;
  return fx;
}
function drawHealEffect(ctx,x,y,elapsed,seed,reduced){
  if(elapsed>=HEAL_FX_MS)return;
  ctx.save();
  ctx.globalAlpha=1;
  // Soft localized vitality glow on the knight's body (no outline ring).
  if(elapsed<520){
    const glowT=elapsed/520;
    const fade=elapsed<90?elapsed/90:Math.pow(Math.max(0,1-(elapsed-90)/430),1.6);
    const alpha=fade*(reduced?.24:.3);
    const r=reduced?30:26+glowT*10;
    const glow=ctx.createRadialGradient(x,y-2,3,x,y-2,r);
    glow.addColorStop(0,`rgba(218,255,228,${alpha})`);
    glow.addColorStop(.48,`rgba(110,236,162,${alpha*.58})`);
    glow.addColorStop(1,'rgba(72,214,132,0)');
    ctx.save();
    ctx.globalCompositeOperation='lighter';
    circle(ctx,x,y-2,r,glow);
    ctx.restore();
  }
  if(reduced){
    const alpha=Math.max(0,1-elapsed/480);
    if(alpha>0.02){
      paintProcessedEffect(ctx,'healingMote',x-12,y-10,16,elapsed,{reduced:true,alpha});
      paintProcessedEffect(ctx,'healingMote',x+13,y-18,12,elapsed,{reduced:true,alpha:alpha*.85});
    }
    ctx.restore();
    return;
  }
  // Gentle rising vitality wisps along the knight's silhouette.
  ctx.save();
  ctx.globalCompositeOperation='lighter';
  ctx.lineCap='round';
  for(let i=0;i<3;i++){
    const delay=i*95,dur=340;
    const age=elapsed-delay;
    if(age<0||age>=dur)continue;
    const p=age/dur,ease=1-(1-p)*(1-p);
    const lane=(i-1)*11+Math.sin(seed*1.7+i*2.4)*4;
    const wx=x+lane+Math.sin(p*Math.PI*1.3+seed+i*2.1)*3.2;
    const wy=y+13-ease*33;
    const len=9+Math.sin(p*Math.PI)*5;
    const alpha=Math.sin(p*Math.PI)*.52;
    const grad=ctx.createLinearGradient(wx,wy-len,wx,wy+3);
    grad.addColorStop(0,'rgba(224,255,234,0)');
    grad.addColorStop(.35,`rgba(216,255,230,${alpha})`);
    grad.addColorStop(1,`rgba(96,232,154,0)`);
    ctx.strokeStyle=grad;
    ctx.lineWidth=2.2;
    ctx.beginPath();ctx.moveTo(wx,wy-len);ctx.lineTo(wx,wy+3);ctx.stroke();
  }
  // Tiny floating mint/cream light specks.
  for(let i=0;i<4;i++){
    const delay=i*75,dur=360;
    const age=elapsed-delay;
    if(age<0||age>=dur)continue;
    const p=age/dur,ease=1-(1-p)*(1-p);
    const angle=seed+i*1.68;
    const sx=x+Math.cos(angle)*15+Math.sin(p*Math.PI*1.5+i)*3;
    const sy=y+8+(i%2)*6-ease*(28+(i%3)*5);
    const alpha=Math.sin(p*Math.PI)*.85;
    const sz=i%2===0?2.5:2;
    ctx.fillStyle=i%2===0?`rgba(226,255,235,${alpha})`:`rgba(124,242,172,${alpha})`;
    ctx.fillRect(Math.round(sx-sz/2),Math.round(sy-sz/2),sz,sz);
  }
  ctx.restore();
  // Staggered, organic healingMote sparkles at varied sizes and timings.
  const motes=[
    {delay:20,dur:360,baseX:-12,baseY:3,rise:26,size:14},
    {delay:125,dur:370,baseX:11,baseY:7,rise:30,size:17},
    {delay:225,dur:360,baseX:0,baseY:-3,rise:24,size:13},
  ];
  for(let i=0;i<motes.length;i++){
    const m=motes[i],age=elapsed-m.delay;
    if(age<0||age>=m.dur)continue;
    const p=age/m.dur,ease=1-(1-p)*(1-p);
    const jitterX=Math.sin(seed*2.3+i*2.1)*4.5;
    const sway=Math.sin(p*Math.PI*1.4+seed+i*1.9)*3.5;
    const mx=x+m.baseX+jitterX+sway;
    const my=y+m.baseY-ease*m.rise;
    const alpha=p<.18?p/.18:Math.max(0,1-(p-.18)/.82);
    paintProcessedEffect(ctx,'healingMote',mx,my,m.size,age,{alpha,reduced:false});
  }
  ctx.restore();
}
function drawVerticalBolt(ctx,x,targetY,elapsed,duration,seed,opts={}){
  const topY=Math.min(-24,targetY-320),span=Math.max(40,targetY-topY);
  const fallMs=opts.fallMs??55;
  const progress=opts.reduced||fallMs<=0?1:Math.min(1,elapsed/fallMs);
  const endY=topY+span*progress,fade=Math.max(0,1-elapsed/duration);
  if(fade<=0||endY<=topY)return;
  const steps=Math.max(5,Math.ceil(span/46)),jitter=opts.jitter??11;
  const pts=[];
  for(let i=0;i<=steps;i++){
    const py=topY+span*(i/steps);
    const px=i===steps?x:x+Math.sin(seed*9+i*2.1)*jitter;
    pts.push([px,py]);
  }
  const trace=()=>{
    ctx.beginPath();ctx.moveTo(pts[0][0],pts[0][1]);
    for(let i=1;i<pts.length;i++){
      const [px,py]=pts[i],[lx,ly]=pts[i-1];
      if(py>=endY){
        const frac=py>ly?(endY-ly)/(py-ly):1;
        ctx.lineTo(lx+(px-lx)*frac,endY);
        break;
      }
      ctx.lineTo(px,py);
    }
    ctx.stroke();
  };
  ctx.save();ctx.lineJoin='round';ctx.lineCap='round';
  ctx.globalAlpha*=Math.min(1,fade*1.35);
  ctx.strokeStyle=opts.color||'#fff1a8';ctx.lineWidth=(opts.width||4.5)*fade+1.2;trace();
  ctx.strokeStyle=opts.core||'#ffffff';ctx.lineWidth=Math.max(1,((opts.width||4.5)*.45)*fade);trace();
  ctx.restore();
}
function drawFallingStrikeSprite(ctx,canvasWidth,x,y,elapsed,seed,reduced,spec){
  const topY=Math.min(-24,y-320),fallMs=spec.fallMs??55;
  const progress=reduced?1:Math.min(1,elapsed/fallMs);
  const clipBottom=topY+(y+22-topY)*progress;
  ctx.save();
  if(!reduced&&progress<1){
    ctx.beginPath();ctx.rect(0,topY-10,canvasWidth,clipBottom-(topY-10));ctx.clip();
  }
  if(elapsed<spec.boltEndMs){
    drawVerticalBolt(ctx,x+spec.joinX,y+spec.joinY,elapsed,spec.boltEndMs,seed,{
      color:spec.color,core:spec.core,width:spec.width||3.8,jitter:spec.jitter||9,fallMs:0,reduced
    });
  }
  paintProcessedEffect(ctx,spec.key,x,y+spec.offsetY,spec.size,elapsed,{left:spec.duration-elapsed,reduced});
  ctx.restore();
}
function drawHealBeamSmite(ctx,x,y,elapsed,reduced,targetR){
  const duration=380,fallMs=85,r=Math.max(18,targetR||22);
  const scale=Math.min(7.5,Math.max(2.7,r*.135));
  const w=64*scale,h=96*scale,landY=y-26*scale;
  if(reduced){
    const frame=elapsed<220?2:3,alpha=Math.min(1,(duration-elapsed)/90);
    if(elapsed<120)paintProcessedEffect(ctx,'heavenSmite',x,landY,w,0,{height:h,frame:0,alpha:1-elapsed/120,reduced:true});
    paintProcessedEffect(ctx,'heavenSmite',x,landY,w,0,{height:h,frame,alpha,reduced:true});
    return;
  }
  const topY=Math.min(-h*.6-20,y-380);
  if(elapsed<fallMs){
    const p=elapsed/fallMs,eased=.2*p+.8*p*p,curY=topY+(landY-topY)*eased;
    const streakBottom=curY-h*.22;
    if(streakBottom>topY){
      ctx.save();ctx.lineCap='butt';
      ctx.strokeStyle='rgba(255,222,102,.55)';ctx.lineWidth=9*scale;
      ctx.beginPath();ctx.moveTo(x,topY);ctx.lineTo(x,streakBottom);ctx.stroke();
      ctx.strokeStyle='rgba(255,252,232,.9)';ctx.lineWidth=3.6*scale;
      ctx.beginPath();ctx.moveTo(x,topY);ctx.lineTo(x,streakBottom);ctx.stroke();
      ctx.restore();
    }
    paintProcessedEffect(ctx,'heavenSmite',x,curY,w,0,{height:h,frame:0,reduced:false});
    return;
  }
  const after=elapsed-fallMs,remain=duration-fallMs;
  if(after<95){
    const fade=1-after/95;
    ctx.save();ctx.lineCap='butt';
    ctx.strokeStyle=`rgba(255,222,102,${(.55*fade).toFixed(3)})`;ctx.lineWidth=(10*scale)*fade+2;
    ctx.beginPath();ctx.moveTo(x,topY);ctx.lineTo(x,y);ctx.stroke();
    ctx.strokeStyle=`rgba(255,252,232,${(.9*fade).toFixed(3)})`;ctx.lineWidth=(4*scale)*fade+1;
    ctx.beginPath();ctx.moveTo(x,topY);ctx.lineTo(x,y);ctx.stroke();
    ctx.restore();
    paintProcessedEffect(ctx,'heavenSmite',x,landY,w,0,{height:h,frame:0,alpha:fade,reduced:false});
  }
  if(after<160){
    const u=after/160,fade=1-u;
    circle(ctx,x,y,r*.65+r*1.45*u,null,`rgba(255,232,140,${(.85*fade).toFixed(3)})`,(1.2+scale*.9)*fade+.6);
  }
  const frame=after<185?2:3,alpha=Math.min(1,(remain-after)/90);
  paintProcessedEffect(ctx,'heavenSmite',x,landY,w,0,{height:h,frame,alpha,reduced:false});
}
function drawFeedback(ctx,camera,width,height,time,reduced,slamPalette){
  drawState.effects.forEach(fx=>{
    const elapsed=Math.max(0,time-fx.born),t=elapsed/1000;
    const x=width/2+fx.x-camera.x,y=height/2+fx.y-camera.y;
    const color=fx.type==='hurt'?'#ff9b87':fx.type==='shield'?'#b0d3fc':fx.type==='level'?'#c4eca6':'#ffe4a4';
    ctx.save();ctx.globalAlpha=Math.max(0,1-t);
    if(fx.type==='shieldBreak'){ctx.globalAlpha=1;drawShieldShatter(ctx,x,y,(fx.r||25)+13,elapsed,fx.born,reduced);}
    const critTransfer=fx.type==='lightning'&&(fx.aug==='critChain'||fx.aug==='overkill');
    const healBeamSmite=fx.type==='smite'&&fx.aug==='healBeamSmite';
    const splashSmite=fx.type==='smite'&&fx.aug==='judgmentSmiteSplash';
    const fallingLightning=fx.type==='lightning'&&(fx.aug==='thunderLedger'||fx.aug==='slotMachine'||fx.aug==='blindRoulette'||fx.aug==='fateFloorRoulette');
    const smite=healBeamSmite||splashSmite?null:fx.aug==='eraOfSmite'?['art503',78,220]:fx.aug==='judgmentSmite'?['smiteImpact',110,260]:['smiteImpact',60,200];
    const lightning=fallingLightning?null:fx.aug==='eraOfSmite'?['art503',56,220]:['smiteImpact',44,200];
    if(fx.type==='bomb')drawMonsterBlast(ctx,fx,x,y,elapsed,reduced);
    if(fx.type==='crit'&&elapsed<320){ctx.save();ctx.globalAlpha=1;drawBlastFx(ctx,'crit',x,y,fx.r||68,elapsed/320,fx.seed||0,reduced);ctx.restore();}
    const fxArt={smite,lightning:critTransfer?null:lightning,
      critical:['criticalHit',60,200],burn:['localFlame',36,300],blink:['blinkRift',72,360],
      highRollerJackpot:['art494',100,650]};
    const art=fxArt[fx.type];
    // 성광의 창: 빛의 검이 화면 상단 밖에서 빠르게 낙하해 적 중심에 꽂힌다.
    if(healBeamSmite&&elapsed<380)drawHealBeamSmite(ctx,x,y,elapsed,reduced,fx.r);
    if(fx.type==='lightning'&&fx.aug==='thunderLedger'&&elapsed<230){
      drawFallingStrikeSprite(ctx,width,x,y,elapsed,fx.seed||0,reduced,{
        key:'thunderLedgerStrike',size:94,duration:230,offsetY:-38,joinX:10,joinY:-80,
        color:'#b996ff',core:'#f3f7ff',width:3.8,boltEndMs:170
      });
    }
    if(fx.type==='lightning'&&(fx.aug==='slotMachine'||fx.aug==='blindRoulette'||fx.aug==='fateFloorRoulette')&&elapsed<200){
      drawFallingStrikeSprite(ctx,width,x,y,elapsed,fx.seed||0,reduced,{
        key:'art491',size:84,duration:200,offsetY:-36,joinX:2,joinY:-75,
        color:'#ffe07a',core:'#fffdf0',width:4.2,boltEndMs:150
      });
    }
    if(art&&elapsed<art[2]&&(fx.type!=='smite'||reduced||elapsed>=35)){
      paintProcessedEffect(ctx,art[0],x,y+(art[3]||0),art[1],elapsed,{left:art[2]-elapsed,reduced});
    }
    if(fx.type==='aoeAbsorb'&&elapsed<AOE_ABSORB_MS){
      const anchor=drawState.absorbAnchor||{x:fx.toX,y:fx.toY};
      ctx.save();ctx.globalAlpha=1;drawAoeAbsorb(ctx,x,y,width/2+anchor.x-camera.x,height/2+anchor.y-camera.y,fx.r||60,elapsed/AOE_ABSORB_MS,fx.seed,reduced);ctx.restore();
    }
    if(fx.type==='betray'&&elapsed<BETRAY_MS){ctx.save();ctx.globalAlpha=1;drawBetray(ctx,x,y,width/2+(fx.toX??fx.x)-camera.x,height/2+(fx.toY??fx.y)-camera.y,elapsed,fx.seed||0,reduced);ctx.restore();}
    if(fx.type==='turretGate'&&elapsed<GATE_MS){ctx.save();ctx.globalAlpha=1;drawTurretGate(ctx,x,y,width/2+(fx.toX??fx.x)-camera.x,height/2+(fx.toY??fx.y)-camera.y,elapsed,reduced,fx.r);ctx.restore();}
    if(fx.type==='aoeRelease'&&elapsed<AOE_RELEASE_MS){ctx.save();ctx.globalAlpha=1;drawAoeRelease(ctx,x,y,fx.r||60,elapsed,fx.seed,reduced);ctx.restore();}
    const deflect=fx.type==='deflect'&&elapsed<effectArt.deflectImpact.duration
      &&paintProcessedEffect(ctx,'deflectImpact',x,y,46,elapsed,{angle:fx.seed,reduced});
    if(fx.type==='heal'&&elapsed<HEAL_FX_MS){
      const anchor=resolveHealAnchor(fx);
      drawHealEffect(ctx,width/2+anchor.x-camera.x,height/2+anchor.y-camera.y,elapsed,fx.seed||0,reduced);
    }
    if(fx.type==='bleed'&&elapsed<400){
      const variant=Math.floor((fx.seed||0)*17)%4;
      paintProcessedEffect(ctx,'bleedDroplet',x+(reduced?0:Math.sin(fx.seed)*elapsed/30),y+(reduced?0:elapsed/25),18,0,{variant,reduced});
    }
    const hitArt=(fx.type==='impact'||fx.type==='kill')&&AUGMENT_HIT_SHEETS[fx.aug];
    if(hitArt&&elapsed<effectArt[hitArt[0]].duration){
      const contact=fx.aug==='colossusDescent'&&Number.isFinite(fx.fromX)&&Number.isFinite(fx.fromY);
      // 충돌 반사 검의 세 번 베기는 칼자국이 겹치지 않도록 매번 다른 각도로 긋는다.
      const angle=contact?Math.atan2(fx.y-fx.fromY,fx.x-fx.fromX):fx.aug==='contactCounterBlade'?fx.seed:0;
      const offset=contact?hitArt[1]*.16:0;
      paintProcessedEffect(ctx,hitArt[0],x+Math.cos(angle)*offset,y+Math.sin(angle)*offset,hitArt[1],elapsed,{angle,reduced});
    }
    if(fx.type==='kill'&&elapsed<KILL_BURST_MS)drawKillBurst(ctx,fx,x,y,elapsed,reduced);
    if(fx.type==='kill'&&drawState.activeSkinId&&ARMOR_MAP[drawState.activeArmorId]?.skin===drawState.activeSkinId)drawSkinKill(ctx,drawState.activeSkinId,fx,x,y,elapsed,reduced);
    if((fx.type==='aftershock'||fx.type==='quake')&&elapsed<450){
      const radius=fx.r||AUGMENT_VALS[fx.type].radius,fade=1-elapsed/450;
      const drawn=paintProcessedEffect(ctx,'art386',x,y,radius*64/28,elapsed,{left:450-elapsed,reduced});
      // The first frame is only a spark. The following cracks show the footprint.
      if(!drawn||(!reduced&&elapsed<450/4))circle(ctx,x,y,radius,null,`rgba(197,238,255,${.65*fade})`,2);
    }
    if(fx.type==='criticalMassBlast'&&elapsed<effectArt.criticalMassBlast.duration){
      paintProcessedEffect(ctx,'criticalMassBlast',x,y,fx.r*2,elapsed,{reduced});
    }
    if(fx.type==='corpseBlast'&&elapsed<480){
      const drawn=paintProcessedEffect(ctx,'art387',x,y,fx.r*64/29,elapsed,
        {left:480-elapsed,reduced,frame:reduced?2:undefined});
      if(!drawn||(!reduced&&elapsed<480/4))circle(ctx,x,y,fx.r,null,`rgba(246,194,138,${.65*(1-elapsed/480)})`,2);
    }
    if(fx.type==='corpse'&&elapsed<420){
      const radius=fx.r||120;
      const drawn=paintProcessedEffect(ctx,'art388',x,y,radius*2,elapsed,
        {left:420-elapsed,reduced,frame:reduced?1:undefined});
      if(!drawn)circle(ctx,x,y,radius*(.25+.75*(elapsed/420)),null,'#d9a7ff',4*(1-elapsed/420)+.5);
    }
    if(fx.type==='shotBurst'&&elapsed<280){
      paintProcessedEffect(ctx,'art405',x,y,fx.r*2,elapsed,{reduced});
    }
    if(critTransfer&&elapsed<280){
      drawAugmentTransfer(ctx,'art395',fx,x,y,camera,width,height,elapsed,reduced);
    }
    if((fx.type==='impact'||fx.type==='kill')&&fx.aug==='flexBlade'&&elapsed<300){
      drawAugmentTransfer(ctx,'art396',fx,x,y,camera,width,height,elapsed,reduced);
    }
    if((fx.type==='impact'||fx.type==='kill')&&fx.aug==='pacifistCounter'&&elapsed<250){
      paintProcessedEffect(ctx,'art426',x,y,48,elapsed,{reduced});
    }
    if((fx.type==='impact'||fx.type==='kill')&&fx.aug==='painEcho'&&elapsed<300){
      const t=elapsed/300;
      if(elapsed<240)paintProcessedEffect(ctx,'art416',x,y,68,elapsed,{angle:0,reduced});
      ctx.save();
      ctx.globalAlpha=1-t;
      // Crimson hit ring + radiating sparks
      circle(ctx,x,y,10+t*28,null,'#fb7185',2.4*(1-t)+.6);
      if(fx.echoLast)circle(ctx,x,y,14+t*40,null,'#fde047',2.6*(1-t)+.6);
      if(!reduced){
        for(let i=0;i<6;i++){
          const a=i*Math.PI/3+.25,r1=6+t*18,r2=14+t*26;
          ctx.strokeStyle=fx.echoLast&&i%2===0?'#fde047':'#fda4af';
          ctx.lineWidth=2*(1-t)+.5;
          ctx.beginPath();
          ctx.moveTo(x+Math.cos(a)*r1,y+Math.sin(a)*r1);
          ctx.lineTo(x+Math.cos(a)*r2,y+Math.sin(a)*r2);
          ctx.stroke();
        }
      }
      ctx.restore();
    }
    if(fx.type==='resonanceBell'&&elapsed<500){
      ctx.save();ctx.translate(x,y);
      drawResonanceRipple(ctx,{r:fx.r||AUGMENT_VALS.resonanceBell.range,armIn:-elapsed,left:500-elapsed},reduced);
      ctx.restore();
      if(elapsed<360)paintProcessedEffect(ctx,'art402',x,y,(fx.r||AUGMENT_VALS.resonanceBell.range)*2,elapsed,{reduced});
    }
    if(fx.type==='flashSlash'&&elapsed<280){
      const angle=fx.slashAngle||0;
      paintProcessedEffect(ctx,'art416',x,y,92,elapsed,{angle:-(angle+Math.PI/2),reduced});
    }
    if(fx.type==='blinkStrike'&&elapsed<360){
      const radius=fx.r||AUGMENT_VALS.blinkStrike.radius,fade=1-elapsed/360;
      const drawn=paintProcessedEffect(ctx,'art389',x,y,radius*64/28,elapsed,
        {reduced,frame:reduced?2:undefined});
      if(!drawn||(!reduced&&elapsed<180)){
        circle(ctx,x,y,radius,`rgba(133,211,255,${.14*fade})`,`rgba(159,216,255,${.7*fade})`,1+2*fade);
      }
    }
    if(elapsed<360&&fx.r>0){
      const burstArt={devourerStarHit:'art412Hit',escape:'art413',timeStop:'art422',selfDestruct:'art424'}[fx.type];
      if(burstArt)paintProcessedEffect(ctx,burstArt,x,y,fx.r*2,elapsed,{reduced});
    }
    // 망령 군주: 나에게서 적에게 망령 검(영혼 불꽃)이 날아간다.
    if((fx.type==='impact'||fx.type==='kill')&&fx.aug==='ghostPhantomLord'&&elapsed<240){
      drawAugmentTransfer(ctx,'art397',fx,x,y,camera,width,height,elapsed,reduced);
    }
    if(fx.type==='lightning'&&fx.aug==='soulBond'&&elapsed<260){
      drawAugmentTransfer(ctx,'art425',fx,x,y,camera,width,height,elapsed,reduced);
    }
    if((fx.type==='impact'||fx.type==='kill')&&['wallPinStun','wallImpact','wallBang'].includes(fx.aug)&&elapsed<320){
      const angle=Math.abs(fx.x)>Math.abs(fx.y)?(fx.x>0?Math.PI:0):(fx.y>0?-Math.PI/2:Math.PI/2);
      paintProcessedEffect(ctx,'art418',x,y,80,elapsed,{angle,reduced});
    }
    if(fx.type==='battleRhythm'&&elapsed<360){
      paintProcessedEffect(ctx,'criticalImpact',x,y-35,46,elapsed,{left:360-elapsed,reduced});
    }
    if(fx.type==='slam'&&elapsed<GROUND_SLAM_MS&&!slamPalette.solid)drawGroundSlam(ctx,fx,x,y,elapsed,reduced,slamPalette);
    if(!reduced){
      if(['level','shockwave','shield'].includes(fx.type)&&!(fx.bladeContact&&fx.type==='shield')){
        const duration=fx.type==='shockwave'?450:650;
        if(elapsed<duration){const t=elapsed/duration;circle(ctx,x,y,12+t*(fx.type==='shockwave'?Math.max(12,(fx.r||122))-12:fx.type==='level'?140:60),null,color,3*(1-t)+.5);}
      }
      if(fx.type==='exhaust'&&elapsed<EXHAUST_FX_MS){
        const t=elapsed/EXHAUST_FX_MS,fade=1-t;
        ctx.save();ctx.translate(x,y);
        skillZoneFx.isolated(ctx,pixels=>{
          pixels.fillStyle=`rgba(140,90,210,${.22*fade})`;pixels.strokeStyle=`rgba(190,150,255,${.9*fade})`;pixels.lineWidth=3*fade+1;
          pixels.beginPath();pixels.ellipse(0,18,16+t*14,7+t*6,0,0,TAU);pixels.fill();pixels.stroke();
          pixels.lineCap='round';
          for(let i=0;i<7;i++){
            const lx=(i-3)*6,phase=(t*1.6+i*.31)%1,top=-52+phase*58;
            pixels.strokeStyle=`rgba(${i%2?'205,170,255':'160,110,235'},${.85*fade*(1-phase*.5)})`;pixels.lineWidth=2;
            pixels.beginPath();pixels.moveTo(lx,top);pixels.lineTo(lx,top+16+(i%3)*5);pixels.stroke();
          }
        });
        ctx.restore();
      }
      const RINGS={turret:[34,'#e6c87f',350],ignite:[50,'#ff8a3d',500]};
      const ring=RINGS[fx.type];
      if(ring&&elapsed<ring[2]){const t=elapsed/ring[2];circle(ctx,x,y,ring[0]*(.25+.75*t),null,ring[1],4*(1-t)+.5);}
      if(fx.type==='balloonPop'&&elapsed<240){
        const t=elapsed/240,fade=1-t,r=6+t*(fx.r||16);
        circle(ctx,x,y,r,null,`rgba(255,176,176,${.8*fade})`,2*fade+.5);
        for(let i=0;i<6;i++){
          const a=fx.seed+i/6*TAU,d0=4+t*10,d1=d0+5*fade+1;
          ctx.strokeStyle=i%2?`rgba(255,235,235,${.9*fade})`:`rgba(255,120,120,${.85*fade})`;
          ctx.lineWidth=1.5*fade+.5;
          ctx.beginPath();ctx.moveTo(x+Math.cos(a)*d0,y+Math.sin(a)*d0);ctx.lineTo(x+Math.cos(a)*d1,y+Math.sin(a)*d1);ctx.stroke();
        }
      }
      if(fx.type==='nova'&&elapsed<NOVA_DURATION)drawNova(ctx,x,y,elapsed/NOVA_DURATION,fx.seed);
      if(fx.type==='lightning'&&!critTransfer&&elapsed<220&&fx.fromX!=null){
        const fx0=width/2+fx.fromX-camera.x,fy0=height/2+fx.fromY-camera.y;
        const mx=(fx0+x)/2,my=(fy0+y)/2,dx=(x-fx0)/2,dy=(y-fy0)/2;
        ctx.save();ctx.translate(mx,my);
        skillZoneFx.isolated(ctx,pixels=>{
          pixels.strokeStyle='#cfe8ff';pixels.lineWidth=2.5;pixels.beginPath();pixels.moveTo(-dx,-dy);
          for(let i=1;i<6;i++){const f=i/6;pixels.lineTo(-dx+2*dx*f+Math.sin(fx.seed*7+i*3)*10,-dy+2*dy*f+Math.cos(fx.seed*5+i*2)*10);}
          pixels.lineTo(dx,dy);pixels.stroke();
        });
        ctx.restore();
      }
      if(fx.type==='shard'&&fx.aug==='soulFlame'&&elapsed<240){
        drawAugmentTransfer(ctx,'art397',fx,x,y,camera,width,height,elapsed,reduced);
      }else if(fx.type==='shard'&&fx.aug!=='shotBurst'&&elapsed<240&&fx.fromX!=null){
        const sx=width/2+fx.fromX-camera.x,sy=height/2+fx.fromY-camera.y,f=elapsed/240,hx=sx+(x-sx)*Math.min(1,f*1.6),hy=sy+(y-sy)*Math.min(1,f*1.6);
        ctx.strokeStyle=`rgba(190,240,255,${1-f})`;ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(sx+(x-sx)*Math.max(0,f*1.6-.4),sy+(y-sy)*Math.max(0,f*1.6-.4));ctx.lineTo(hx,hy);ctx.stroke();
        ctx.fillStyle='#e8fbff';ctx.fillRect(hx-2,hy-2,4,4);
      }
      if(fx.type==='smite'&&!healBeamSmite&&!splashSmite&&elapsed<260){
        const judgeBolt=fx.aug==='judgmentSmite';
        drawVerticalBolt(ctx,x,y,elapsed,260,fx.seed||0,{color:judgeBolt?'#ffe066':'#fff1a8',core:'#ffffff',width:judgeBolt?8:4.5,fallMs:55,reduced});
      }
      if(fx.type==='deflect'&&!deflect&&elapsed<effectArt.deflectImpact.duration){
        if(!paintEffectArt(ctx,'impact',x,y,32,fx.seed,1-elapsed/250)){
          ctx.save();ctx.translate(x,y);ctx.rotate(fx.seed);ctx.fillStyle='#fff6d8';ctx.fillRect(-14,-1.5,28,3);ctx.restore();
        }
      }
      if(fx.type==='pickup'&&elapsed<500){
        const age=elapsed/500;
        for(let i=0;i<5;i++){const a=fx.seed+i/5*TAU,r=(1-age)*20;circle(ctx,x+Math.cos(a)*r,y+Math.sin(a)*r,1.8,color);}
      }
    }
    ctx.restore();
  });
}
function drawPixelLevelUpAura(ctx,x,y,elapsed,reduced,seed){
  paintPixelEffect(ctx,x,y,142,pixels=>drawLevelUpAura(pixels,0,0,elapsed,reduced,seed));
}
function showShieldBreak(id,stamp,pos,r,serverNow,time){
  if(!(stamp>0)||serverNow-stamp>=1000||stamp<=(seenShieldBreaks.get(id)||0))return;
  seenShieldBreaks.set(id,stamp);
  addEffect('shieldBreak',{x:pos.x,y:pos.y,r},'',time);
}
function drawChest(ctx,orb,x,y,time,reduced){
  const bob=reduced?0:Math.sin(time/260)*2;
  if(orb.energy&&paintProcessedEffect(ctx,'energyDrink',x,y,(orb.r||22)*1.65,time,{reduced}))return;
  if(paintProcessedEffect(ctx,chestArt(orb),x,y+bob,(orb.r||22)*2.5,0,{frame:0}))return;
  ctx.save();
  ctx.fillStyle = 'rgba(240, 195, 106, 0.22)';
  ctx.beginPath();ctx.arc(x, y + bob, 24, 0, Math.PI * 2);ctx.fill();
  ctx.fillStyle = '#b9822f';ctx.fillRect(x - 15, y - 9 + bob, 30, 20);
  ctx.fillStyle = '#e8bc3d';ctx.fillRect(x - 15, y - 9 + bob, 30, 7);
  ctx.fillStyle = '#4a2f12';ctx.fillRect(x - 3, y - 3 + bob, 6, 8);
  ctx.lineWidth = 2;ctx.strokeStyle = '#4a2f12';ctx.strokeRect(x - 15, y - 9 + bob, 30, 20);
  ctx.restore();
}

function drawPracticeTarget(ctx,x,y,r,hit,hp){
  ctx.fillStyle='#402b26';
  ctx.fillRect(x-5,y+r*.6,10,r*.85);
  ctx.fillRect(x-r*.65,y+r*1.33,r*1.3,5);
  const board=hit?'#fff1ca':'#e5d1a3';
  circle(ctx,x,y,r,board,'#402b26',3);
  circle(ctx,x,y,r*.74,'#a85042');
  circle(ctx,x,y,r*.51,board);
  circle(ctx,x,y,r*.26,'#a85042');
  for(let i=0;i<5;i++){
    ctx.fillStyle=i<hp?'#c4eca6':'#402b26';
    ctx.fillRect(x-24+i*10,y-r-12,8,4);
  }
}

const FIELD_EVENT_LABELS={
  rush:'무쌍 러시',convoy:'보물수레',blood:'피의 제단 · 체력 20%',ward:'수호 거점',
};
// 2px 격자에 맞춘 사각형. 필드 이벤트 오브젝트를 픽셀 느낌으로 그린다.
function px(ctx,color,x,y,w,h){ctx.fillStyle=color;ctx.fillRect(Math.round(x/2)*2,Math.round(y/2)*2,Math.max(2,Math.round(w/2)*2),Math.max(2,Math.round(h/2)*2));}
function drawTreasureCart(ctx,x,y,t,hitGlow,left){
  ctx.save();ctx.translate(x,0);if (left) ctx.scale(-1,1);
  const art=paintProcessedEffect(ctx,'fieldTreasureCart',0,y-8,72,t,{height:54});
  ctx.restore();
  if (art) {
    if (hitGlow>0) {ctx.save();ctx.globalAlpha=hitGlow;circle(ctx,x,y-8,40,'rgba(255,220,90,.35)');ctx.restore();}
    return;
  }
  const bob=Math.round(Math.sin(t/90))*2;
  px(ctx,'rgba(0,0,0,.28)',x-30,y+14,60,8);
  // 금화 더미
  px(ctx,'#7a4a12',x-20,y-24+bob,40,4);
  px(ctx,'#ffd34d',x-18,y-30+bob,36,8);px(ctx,'#fff1a0',x-10,y-34+bob,12,4);px(ctx,'#ffd34d',x+4,y-36+bob,10,6);
  px(ctx,'#fff8d0',x-6,y-32+bob,2,2);px(ctx,'#fff8d0',x+8,y-34+bob,2,2);
  // 수레 몸통
  px(ctx,'#2a1708',x-28,y-22,56,26);
  px(ctx,'#8b5a2b',x-26,y-20,52,22);
  px(ctx,'#a8733a',x-26,y-20,52,4);
  px(ctx,'#6b3f1a',x-26,y-10,52,2);
  px(ctx,'#d9b24a',x-26,y-20,4,22);px(ctx,'#d9b24a',x+22,y-20,4,22);
  // 바퀴
  for (const wx of [x-16,x+16]) {
    px(ctx,'#2a1708',wx-8,y,16,16);px(ctx,'#5c3a1c',wx-6,y+2,12,12);px(ctx,'#2a1708',wx-2,y+6,4,4);
    const spoke=Math.floor(t/80)%2;
    if (spoke) {px(ctx,'#8b5a2b',wx-6,y+6,12,2);} else {px(ctx,'#8b5a2b',wx-2,y+2,2,12);}
  }
  if (hitGlow>0) {ctx.save();ctx.globalAlpha=hitGlow;circle(ctx,x,y-8,40,'rgba(255,220,90,.35)');ctx.restore();}
}
function drawRift(ctx,x,y,inner,outer,t){
  ctx.save();
  ctx.beginPath();ctx.arc(x,y,outer,0,TAU);ctx.arc(x,y,inner,0,TAU,true);
  ctx.fillStyle='rgba(28,8,44,.32)';ctx.fill('evenodd');
  const mid=(inner+outer)/2,count=Math.max(48,Math.round(mid/12));
  const crackCount=Math.max(20,Math.round(mid/28));
  let drewArt=false;
  for (let i=0;i<crackCount;i++) {
    const a=i/crackCount*TAU,j=Math.sin(i*12.9898)*.5+.5;
    const r=inner+(outer-inner)*(.25+.5*j);
    const pulse=.65+.35*Math.sin(t/240+i*1.7);
    if (paintProcessedEffect(ctx,'fieldRiftCrack',x+Math.cos(a)*r,y+Math.sin(a)*r,48,0,{frame:i%4,angle:a+Math.PI/2,alpha:pulse,height:24})) drewArt=true;
    else break;
  }
  if (!drewArt) {
    ctx.lineCap='square';
    for (let i=0;i<count;i++) {
      const a=i/count*TAU,j=Math.sin(i*12.9898)*.5+.5,k=Math.sin(i*78.233)*.5+.5;
      const r0=inner+(outer-inner)*(.15+.3*j),r1=inner+(outer-inner)*(.55+.35*k);
      const bend=(k-.5)*.03;
      const pulse=.55+.45*Math.sin(t/240+i*1.7);
      ctx.strokeStyle=`rgba(190,110,255,${.35+.5*pulse})`;ctx.lineWidth=4;
      ctx.beginPath();ctx.moveTo(x+Math.cos(a)*r0,y+Math.sin(a)*r0);ctx.lineTo(x+Math.cos(a+bend)*r1,y+Math.sin(a+bend)*r1);ctx.stroke();
      ctx.strokeStyle='#160622';ctx.lineWidth=2;ctx.stroke();
    }
  }
  ctx.strokeStyle='rgba(190,110,255,.45)';ctx.lineWidth=2;
  ctx.beginPath();ctx.arc(x,y,inner,0,TAU);ctx.stroke();
  ctx.beginPath();ctx.arc(x,y,outer,0,TAU);ctx.stroke();
  ctx.restore();
}
function drawBloodAltar(ctx,x,y,t,progress){
  if (paintProcessedEffect(ctx,'fieldBloodAltar',x,y-4,56,t,{height:56})) {
    if (progress>0) {const h=Math.round(progress*10);px(ctx,'#c2121f',x-2,y-14-h,4,h);}
    return;
  }
  const glow=.5+.5*Math.sin(t/200);
  px(ctx,'rgba(0,0,0,.3)',x-24,y+12,48,8);
  px(ctx,'#1d1416',x-22,y-14,44,30);
  px(ctx,'#5a4a4e',x-20,y-12,40,26);px(ctx,'#776468',x-20,y-12,40,4);
  px(ctx,'#3d3033',x-20,y+2,40,2);px(ctx,'#3d3033',x-4,y-8,2,8);px(ctx,'#3d3033',x+8,y+4,2,8);
  px(ctx,'#1d1416',x-14,y-20,28,8);px(ctx,'#7d0f18',x-12,y-18,24,4);
  px(ctx,`rgba(255,70,80,${.5+.5*glow})`,x-10,y-18,20,2);
  if (progress>0) {const h=Math.round(progress*10);px(ctx,'#c2121f',x-2,y-14-h,4,h);}
}
// 수호 인형 시트: 0 온전, 1 맞는 순간, 2 체력 절반 이하, 3 곧 부서짐.
function dollFrame(event,t){
  if (!event.armed||!event.hpmax) return 0;
  if (t-dollHits.at<160) return 1;
  const ratio=(event.hp||0)/event.hpmax;
  return ratio>.5?0:ratio>.2?2:3;
}
function drawWardDoll(ctx,x,y,t,armed,frame=0){
  if (paintProcessedEffect(ctx,'fieldWardDoll',x,y-8,48,0,{frame,height:58})) return;
  const sway=armed?Math.round(Math.sin(t/120))*2:0;
  px(ctx,'rgba(0,0,0,.28)',x-14,y+16,28,6);
  px(ctx,'#3a2a14',x-2,y+2,4,16);
  px(ctx,'#2a1d0c',x-10,y-14+sway,20,20);
  px(ctx,'#d8b45a',x-8,y-12+sway,16,16);px(ctx,'#b8913d',x-8,y-2+sway,16,2);
  px(ctx,'#2a1d0c',x-16,y-8+sway,32,6);px(ctx,'#d8b45a',x-14,y-6+sway,28,2);
  px(ctx,'#2a1d0c',x-8,y-28+sway,16,16);px(ctx,'#ecd189',x-6,y-26+sway,12,12);
  px(ctx,'#2a1d0c',x-4,y-22+sway,2,2);px(ctx,'#2a1d0c',x+2,y-22+sway,2,2);
  px(ctx,'#a3313a',x-6,y-30+sway,12,4);
}
function hpBar(ctx,x,y,hp,hpmax){
  const w=44,f=Math.max(0,Math.min(1,hp/hpmax));
  px(ctx,'#172127',x-w/2-2,y-2,w+4,8);px(ctx,'#3a4a50',x-w/2,y,w,4);px(ctx,f>.35?'#7fe0a0':'#ff7a6a',x-w/2,y,w*f,4);
}
function fieldLabel(ctx,text,x,y){
  ctx.font='700 12px Galmuri11, monospace';
  ctx.textAlign='center';ctx.lineWidth=3;ctx.strokeStyle='#172127';ctx.fillStyle='#fff2c6';
  ctx.strokeText(text,x,y);ctx.fillText(text,x,y);
}
const VARIANT_CORE_COLORS={element:'#ff8a4c',space:'#b980ff',agile:'#3ef0ad'};
function drawBossEncore(ctx,encore,camera,width,height,t=performance.now()){
  if(!encore||!(encore.remainMs>0))return;
  const dx=encore.x-camera.x,dy=encore.y-camera.y;
  const x0=width/2+dx,y0=height/2+dy,r=encore.r||90;
  if(Math.abs(dx)>width/2+r+40||Math.abs(dy)>height/2+r+40)return;
  ctx.save();
  circle(ctx,x0,y0,r,'rgba(255,90,95,0.14)');
  ctx.strokeStyle='#ff5a5f';ctx.lineWidth=2.5;ctx.setLineDash([8,6]);ctx.lineDashOffset=-t/60;
  ctx.beginPath();ctx.arc(x0,y0,r,0,TAU);ctx.stroke();ctx.setLineDash([]);
  const pct=Math.max(0,Math.min(1,encore.pct||0));
  if(pct>0){
    ctx.strokeStyle='#ffd43b';ctx.lineWidth=4.5;
    ctx.beginPath();ctx.arc(x0,y0,r+6,-Math.PI/2,-Math.PI/2+TAU*pct);ctx.stroke();
  }
  fieldLabel(ctx,`연전의 맹세 (${(encore.remainMs/1000).toFixed(1)}s)`,x0,y0-r-14);
  ctx.restore();
}
function drawVariantCores(ctx,cores,camera,width,height,t=performance.now()){
  if(!Array.isArray(cores)||!cores.length)return;
  for(let i=0;i<cores.length;i++){
    const core=cores[i];
    if(!core)continue;
    const dx=core.x-camera.x,dy=core.y-camera.y;
    if(Math.abs(dx)>width/2+40||Math.abs(dy)>height/2+40)continue;
    const x0=width/2+dx,y0=height/2+dy;
    const color=VARIANT_CORE_COLORS[core.axis]||VARIANT_CORE_COLORS[core.kind]||'#3ef0ad';
    const expiring=(core.remainMs||0)>0&&core.remainMs<3000;
    const blink=expiring?(Math.floor(t/120)%2===0?0.35:1):1;
    const pulse=0.88+0.12*Math.sin(t/220+i);
    const angle=(t/700+i*1.1)%TAU;
    ctx.save();
    ctx.globalAlpha=blink;
    ctx.translate(x0,y0);
    ctx.shadowColor=color;ctx.shadowBlur=14;
    ctx.strokeStyle=color;ctx.lineWidth=1.5;
    ctx.beginPath();ctx.arc(0,0,15*pulse,0,TAU);ctx.stroke();
    ctx.rotate(angle);
    const s=10*pulse;
    ctx.fillStyle=color;
    ctx.beginPath();
    ctx.moveTo(0,-s*1.25);ctx.lineTo(s*0.85,0);ctx.lineTo(0,s*1.25);ctx.lineTo(-s*0.85,0);ctx.closePath();
    ctx.fill();
    ctx.fillStyle='#ffffff';
    ctx.globalAlpha=blink*0.75;
    ctx.beginPath();
    ctx.moveTo(0,-s*0.55);ctx.lineTo(s*0.35,0);ctx.lineTo(0,s*0.55);ctx.lineTo(-s*0.35,0);ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
}
let cartHits={id:null,hits:0,at:0,x:0,left:false},dollHits={id:null,hp:0,at:-1e9},endSeen={key:null,at:0};
function drawFieldEvent(ctx,event,camera,width,height,end){
  const t=performance.now();
  drawBossEncore(ctx,map.bossEncore,camera,width,height,t);
  drawVariantCores(ctx,map.variantCores,camera,width,height,t);
  if (end) {
    const key=`${end.kind}:${end.x}:${end.y}`;
    if (endSeen.key!==key) endSeen={key,at:t-(end.age||0)};
  }
  const endAge=end?t-endSeen.at:Infinity;
  if (end&&endAge<1500) {
    const x=width/2+end.x-camera.x,y=height/2+end.y-camera.y,f=Math.min(1,endAge/1500);
    ctx.save();ctx.globalAlpha=1-f;
    ctx.strokeStyle=end.ok?'#ffe395':'#9aa4a8';ctx.lineWidth=4;
    ctx.beginPath();ctx.arc(x,y,30+120*f,0,TAU);ctx.stroke();
    if (end.ok) for (let i=0;i<10;i++) {const a=i/10*TAU+f;px(ctx,'#ffe395',x+Math.cos(a)*(20+100*f),y+Math.sin(a)*(20+100*f),4,4);}
    ctx.restore();
  }
  if (!event) return;
  const golden=!!event.golden;
  const goldenPrefix=golden?'★ 황금 ':'';
  const dx=event.x-camera.x,dy=event.y-camera.y;
  const x0=width/2+dx,y0=height/2+dy;
  ctx.save();
  if (event.kind==='rush') {
    drawRift(ctx,x0,y0,event.inner||560,event.outer||740,t);
    if (golden) {
      ctx.strokeStyle='#ffd43b';ctx.lineWidth=3;ctx.setLineDash([12,8]);ctx.lineDashOffset=-t/50;
      ctx.beginPath();ctx.arc(x0,y0,event.outer||740,0,TAU);ctx.stroke();ctx.setLineDash([]);
    }
    fieldLabel(ctx,`${goldenPrefix}${FIELD_EVENT_LABELS.rush} · ${event.left}초 · ${event.kills||0}/${event.goal||0}`,width/2,60);
    ctx.restore();
    return;
  }
  const margin=event.kind==='convoy'?40:Math.max(40,event.r||0);
  const onScreen=Math.abs(dx)<=width/2+margin&&Math.abs(dy)<=height/2+margin;
  if (onScreen) {
    if (event.r&&event.kind!=='convoy') {
      const color=golden?'#ffd43b':event.kind==='blood'?'#ff9586':'#92e4d3';
      circle(ctx,x0,y0,event.r,golden?'#ffd43b24':event.kind==='blood'?'#ff958618':'#92e4d318');
      ctx.strokeStyle=color;ctx.lineWidth=golden?3:2;ctx.setLineDash([8,6]);ctx.lineDashOffset=-t/60;
      ctx.beginPath();ctx.arc(x0,y0,event.r,0,TAU);ctx.stroke();ctx.setLineDash([]);
      if (event.progress>0) {
        ctx.strokeStyle=color;ctx.lineWidth=4;
        ctx.beginPath();ctx.arc(x0,y0,event.r+6,-Math.PI/2,-Math.PI/2+TAU*event.progress);ctx.stroke();
      }
    }
    if (event.kind==='convoy') {
      if (cartHits.id!==event.id) cartHits={id:event.id,hits:0,at:0,x:event.x,left:false};
      if ((event.hits||0)>cartHits.hits) {cartHits.hits=event.hits;cartHits.at=t;}
      if (Math.abs(event.x-cartHits.x)>1) {cartHits.left=event.x<cartHits.x;cartHits.x=event.x;}
      if (golden) {
        ctx.save();ctx.strokeStyle='#ffd43b';ctx.lineWidth=2.5;ctx.shadowColor='#ffd43b';ctx.shadowBlur=10;
        ctx.beginPath();ctx.arc(x0,y0,32,0,TAU);ctx.stroke();ctx.restore();
      }
      drawTreasureCart(ctx,x0,y0,t,Math.max(0,1-(t-cartHits.at)/250),cartHits.left);
    } else if (event.kind==='blood') drawBloodAltar(ctx,x0,y0,t,event.progress||0);
    else {
      if (dollHits.id!==event.id) dollHits={id:event.id,hp:event.hp||0,at:-1e9};
      if ((event.hp||0)<dollHits.hp) dollHits.at=t;
      dollHits.hp=event.hp||0;
      drawWardDoll(ctx,x0,y0,t,!!event.armed,dollFrame(event,t));
    }
    if (event.kind==='ward'&&event.hpmax) hpBar(ctx,x0,y0-44,event.hp||0,event.hpmax);
  } else {
    const scale=Math.min(Math.max(1,width/2-72)/Math.abs(dx),Math.max(1,height/2-42)/Math.abs(dy));
    const ax=width/2+dx*scale,ay=height/2+dy*scale;
    ctx.save();ctx.translate(ax,ay);ctx.rotate(Math.atan2(dy,dx));
    ctx.fillStyle=golden?'#ffd43b':(FIELD_EVENT_COLORS[event.kind]||'#ffe395');
    ctx.beginPath();ctx.moveTo(10,0);ctx.lineTo(-7,-6);ctx.lineTo(-7,6);ctx.fill();
    ctx.restore();
  }
  const progress=event.kind==='convoy'?` · ${event.hits||0}/18`:event.kind==='ward'&&event.armed?` · ${Math.floor((event.progress||0)*8)}/8초`:'';
  const label=`${goldenPrefix}${FIELD_EVENT_LABELS[event.kind]} · ${event.left}초${progress}`;
  const lx=Math.max(84,Math.min(width-84,onScreen?x0:width/2+dx*Math.min(1,Math.max(1,width/2-72)/Math.abs(dx||1))));
  const ly=Math.max(16,Math.min(height-8,onScreen?y0-(event.kind==='ward'?58:event.kind==='convoy'?46:(event.r||0)+14):height/2+dy*Math.min(1,Math.max(1,height/2-42)/Math.abs(dy||1))-14));
  fieldLabel(ctx,label,lx,ly);
  ctx.restore();
}
const FIELD_EVENT_COLORS={convoy:'#ffd34d',rush:'#be6eff',blood:'#ff6b6b',ward:'#92e4d3'};

export {
  KILL_ORB_HEIGHT, ORB_ART, ORB_HEIGHT,
  drawAugmentGem, crystal, floor,
  bossEncounterId, drawBossIntro, finePointer, drawGoldenPointers, bossBar, drawPickupPointers, drawLowHealthEdge,
  drawHitContacts, feedback, drawSolidGroundSlams, drawPixelLevelUpAura, showShieldBreak,
  drawChest, drawPracticeTarget, drawFieldEvent, drawBossEncore, drawVariantCores,
};
