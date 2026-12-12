import {enemyWeaponArt} from './enemyWeaponArt';
import {effectArt} from './effectArt';
import {map} from './map';
import {createEnemySprite} from './enemyArt';
import ghostTrailFx from './ghostTrailFx';
import {
  sprites, enemySprites, sprite, spriteSilhouette, neonBody,
  TAU, drawState, activeSwordEffects,
  renderEnemyById, recentRecoilByTarget, recentFlashIds, recentBleedIds,
  maskDashTrails, circle,
  HEALTH_COLOR, PLAYER_HEALTH_COLOR, variantHealthColor, hasEnemyVariant,
  GOLDEN_LIFE_MS, drawCountdownBar, drawHealthFill, drawVulnerableBar, drawHealthTicks, drawEliteHealthFrame, drawPlateBar, drawVariantHealthMark,
  paintPixelEffect, drawPixelGroundStatus, drawPixelDebuffs,
  paintEffectArt, paintProcessedEffect, followAnchor, swordSaintRibbons,
} from './drawSprites';
import {
  ELEMENT_TINT, WEAPON_VARIANT_GLOW, paintSpinnerSword, paintSaintSword, SPINNER_BLADE,
  drawOrbitBladeBounds, withWeaponVariant, variantWeaponPainter, drawWeaponVariantFx,
  SPRITE_SIZE, PENDULUM_BODY_LIFT, PENDULUM_SHEET_SCALE, enemySpriteExtent, FACED, UPRIGHT_ENEMIES,
  enemyPose, enemyArtKey, SICKLER_HANDS, enemySheetPose, shouldFlipUpright,
  VARIANT_FILTER, DRUM_COLORS, spitterTint, chargedSpitterFilter, variantSeed,
  drawVariantBack, drawSwiftGhosts, drawSplitHalves, drawSplitSeam, drawVariantFront,
} from './drawVariants';
import { BOMB_RADIUS, arrowPath } from './drawHazards';
import {
  trailed, SKINNED_CUT_LOOKS, activeSabreSpriteKey, paintExtendedSabre, paintSabre,
  drawSpectralKnight, drawSummoningSprite, actor, drawSwordSaintRibbon,
} from './drawActors';
const {draw:drawReverseAfterimage,silhouette:drawSabreSilhouette}=require('./reverseAfterimage');
const skillZoneFx=require('./skillZoneFx');
const {orbitalBladePose}=require('./enemyWeaponGeometry');
const stalkerTrails=new Map();
function drawStalkerRibbon(ctx,e,time,reduced){
  if(e.type!=='stalker')return;
  const ratio=Math.max(0,Math.min(1,e.rampRatio||0));
  let entry=stalkerTrails.get(e.id);
  if(ratio>0&&!reduced&&Math.hypot(e.vx||0,e.vy||0)>10){
    if(!entry){entry={points:[],ratio:0};stalkerTrails.set(e.id,entry);}
    const pts=entry.points;
    const last=pts[pts.length-1],gap=last?Math.hypot(e.x-last.x,e.y-last.y):Infinity;
    if(gap>110)pts.length=0;
    if(gap>=4)pts.push({x:e.x,y:e.y,t:time});
    entry.ratio=ratio;
  }
  if(!entry)return;
  const pts=entry.points;
  while(pts.length&&time-pts[0].t>=ghostTrailFx.lifetime)pts.shift();
  if(pts.length){
    const k=ratio>0?ratio:entry.ratio;
    const width=enemySpriteExtent(enemyArtKey(e),e.r)/1.4*(.45+.55*k);
    ctx.save();
    ctx.globalAlpha*=Math.pow(k,1.25);
    ghostTrailFx.draw(ctx,pts,time,-e.x,-e.y,width,ghostTrailFx.stalkerLayers);
    ctx.restore();
  }else stalkerTrails.delete(e.id);
}
// Sideways correction per frame of 830-roller-wheel-launch.png (36x56 frames), in source pixels.
const ROLLER_HUB_SHIFT=[0,-1,-2,-2,0,0];
const {applyBodyMotion,trackEnemyMotion,drawEnemyMotionFx,phaseAge:enemyPhaseAge,walkSpeed}=require('./enemyMotion');
const {chargeTelegraph,AUGMENT_VALS}=require('./gameRules');
const {bookVisuals}=require('./skillCasts');

// Share of a shroom's 450ms teleport during which it is invisible (gone from origin, not yet at arrival).
const SHROOM_HIDE=.35;
const missingLooks=new Set();
function warnMissingLook(z){
  if(process.env.NODE_ENV==='production'||missingLooks.has(z.look))return;
  missingLooks.add(z.look);
  console.warn(`drawSkillZones: no look "${z.look}" (zone ${z.id})`);
}
function paintAfterSpin(ctx,z,reduced){
  drawReverseAfterimage(ctx,-z.armIn,z.bladeAngle||0,z.spinDirection||1,z.r,
    (c,r,isHead)=>{
      const fill=isHead?'#dcfffb':'#5beee2';
      c.save();
      if(isHead&&!reduced){c.shadowColor='#5cf2e6';c.shadowBlur=12;}
      if(!spriteSilhouette(c,activeSabreSpriteKey(),-16,-(r-50)-50,32,100,fill))drawSabreSilhouette(c,r,isHead);
      c.restore();
    },reduced);
}

function drawAegisShields(ctx,len,width,alpha){
  // 황금 서약검 검벽: a row of gold heater shields along the wall (SKIN_DESIGN.md).
  if(alpha<=0||len<=0)return;
  const s=Math.max(8,Math.min(14,width*.45)),count=Math.max(1,Math.floor(len/(s*2.4)));
  ctx.save();ctx.globalAlpha*=alpha;ctx.fillStyle='#ffe9a8';ctx.strokeStyle='#8a6418';ctx.lineWidth=1.5;
  for(let i=0;i<count;i++){
    const x=(i+.5)*len/count;
    ctx.beginPath();ctx.moveTo(x-s*.7,-s*.8);ctx.lineTo(x+s*.7,-s*.8);ctx.lineTo(x+s*.7,0);ctx.quadraticCurveTo(x+s*.7,s*.6,x,s);
    ctx.quadraticCurveTo(x-s*.7,s*.6,x-s*.7,0);ctx.closePath();ctx.fill();ctx.stroke();
    ctx.fillStyle='#b07a1e';ctx.fillRect(x-1,-s*.55,2,s*1.1);ctx.fillStyle='#ffe9a8';
  }
  ctx.restore();
}
function drawSkillZones(ctx,me,size,time,reduced,source=map.skillZones,hero=me,foreground=false){
  const sz=source||{list:[]},elapsed=Math.max(0,time-(sz.at||time));
  const screen=(x,y)=>[size.width/2+x-me.pos.x,size.height/2+y-me.pos.y];
  for(const raw of sz.list||[]){
    const isFg=raw.look==='miniKing'||raw.look==='bladeFall';
    if(isFg!==foreground)continue;
    if(raw.look==='laserPointer'&&followAnchor(raw.owner,hero,me))continue;
    const z={...raw,age:(raw.age||0)+elapsed,armIn:raw.armIn-elapsed,left:raw.left-elapsed};
    if(z.left<0)continue;
    if(raw.impactAge!=null&&['miniKing','allyStake','shadowSoul','eraOfTurret'].includes(z.look))z.impactAge=raw.impactAge+elapsed;
    if(z.vx||z.vy){const moveElapsed=raw.armIn>0?Math.max(0,elapsed-raw.armIn):elapsed;const ahead=Math.min(moveElapsed,150,z.moveLeft!=null?Math.max(0,z.moveLeft):150);z.x+=(z.vx||0)*ahead;z.y+=(z.vy||0)*ahead;}
    if(z.attachEnemyId!=null){
      const enemies=drawState.lastEnemyList||drawState.renderEnemies||[];
      let found=null;
      for(let i=0;i<enemies.length;i++){const e=enemies[i];if(e&&String(e.id)===String(z.attachEnemyId)){found=e;break;}}
      if(!found)continue;
      z.x=found.x;z.y=found.y;
    }
    if(z.follow){
      // Caster-attached fields (서리 갑주, 칼날비, 깃발…) ride the knight as
      // drawn, not the server's last snapshot: the local hero is the
      // client-predicted position, others the interpolated one.
      const anchor=followAnchor(z.owner,hero,me);
      if(anchor){z.x=anchor.x;z.y=anchor.y;}
    }
    if(z.tag==='orbitSaw'&&Number.isFinite(z.orbitPhase)){
      const anchor=followAnchor(z.owner,hero,me);
      if(anchor){
        const {orbit,turnMs}=AUGMENT_VALS.eraOfSaw;
        const orbitAge=raw.age+Math.max(0,time-(sz.sentAt??sz.at??time));
        const angle=z.orbitPhase+orbitAge/turnMs*TAU;
        z.x=anchor.x+Math.cos(angle)*orbit;
        z.y=anchor.y+Math.sin(angle)*orbit;
      }
    }
    if(z.look==='discoBall'){
      let owner=null;
      for(const p of [hero,me])if(p&&p.pos&&p.id===z.owner){owner=p;break;}
      if(!owner)for(let i=0;i<drawState.renderPlayers.length;i++){const p=drawState.renderPlayers[i];if(p._id===z.owner&&Number.isFinite(p.x)){owner=p;break;}}
      if(owner&&Number.isFinite(owner.sw_angle)){
        const ox=owner.pos?owner.pos.x:owner.x,oy=owner.pos?owner.pos.y:owner.y;
        const reach=(owner.r||25)+(owner.sw_r||0);
        z.x=ox-Math.sin(owner.sw_angle)*reach;
        z.y=oy-Math.cos(owner.sw_angle)*reach;
      }
    }
    if(foreground&&z.look==='miniKing'){
      const anchor=followAnchor(z.owner,hero,me);
      if(anchor){
        const dx=z.x-anchor.x,dy=z.y-anchor.y,d=Math.hypot(dx,dy),r=AUGMENT_VALS.miniBossFriend.leashRadius;
        if(d>r){z.x=anchor.x+dx*r/d;z.y=anchor.y+dy*r/d;}
      }
    }
    const [x,y]=screen(z.x,z.y),reach=(z.length||0)+(z.r||0)+Math.max(60,z.width||0);
    if(x<-reach||x>size.width+reach||y<-reach||y>size.height+reach)continue;
    const own=z.owner===hero.id,tint=z.support?'140,220,150':own?'120,230,220':'190,160,255';
    const skinCut=own&&!z.red&&SKINNED_CUT_LOOKS.has(z.look)
      ? activeSwordEffects().cut : undefined;
    ctx.save();ctx.translate(x,y);
    if(z.look==='tempestSuction'){
      paintPixelEffect(ctx,0,0,reach,pixels=>{
        pixels.beginPath();
        pixels.arc(0,0,z.r,0,TAU);
        pixels.arc(0,0,z.r-z.ring,0,TAU,true);
        pixels.clip();
        paintProcessedEffect(pixels,'art394',0,0,z.r*2,time,{reduced,alpha:.72});
      });
      ctx.restore();
      continue;
    }
    if(z.umbrella&&z.armIn<=0){
      const anchor=followAnchor(z.owner,hero,me);
      if(anchor)paintPixelEffect(ctx,anchor.x-z.x,anchor.y-z.y-18,40,pixels=>{
        paintProcessedEffect(pixels,'umbrellaCanopy',0,0,56,0,{alpha:.86});
      });
    }
    const paint=(target)=>skillZoneFx.draw(target,z,{tint,skinCut,skinId:own&&!z.red?drawState.activeSkinId:null,reduced,time,paintSilhouette:spriteSilhouette,paintArt:paintEffectArt,paintFx:paintProcessedEffect,paintAfterSpin:(c,zone)=>paintAfterSpin(c,zone,reduced),paintBlade:paintExtendedSabre,paintGhost:(c,opts={})=>{
      const mode=opts.mode||'echo';
      const styles={
        echo:{filter:'hue-rotate(140deg) saturate(2.1) brightness(1.45)',glow:'#6ef7e8',chroma:true},
        echo2:{filter:'hue-rotate(205deg) saturate(2.3) brightness(1.45)',glow:'#a7b8ff',chroma:true},
        echoArt:{filter:'hue-rotate(155deg) saturate(2.2) brightness(1.45)',glow:'#7df5ff',chroma:true},
        timeSplitter:{filter:'hue-rotate(245deg) saturate(2.2) brightness(1.4)',glow:'#d7a6ff',chroma:true},
        fold:{filter:'hue-rotate(185deg) saturate(2) brightness(1.5)',glow:'#8cc8ff',chroma:true},
        squad:{filter:'hue-rotate(205deg) saturate(1.9) brightness(1.45)',glow:'#a7caff',chroma:true},
      };
      const st=styles[mode]||styles.echo;
      const swAngle=Number.isFinite(opts.sweepAngle)?opts.sweepAngle:(opts.angle||0)+Math.PI/2;
      drawSpectralKnight(c,{r:24,filter:st.filter,glow:st.glow,chroma:st.chroma,scanlines:mode==='echoArt'||mode==='fold',reduced,
        sword:Object.assign({angle:swAngle,w:30,h:88,r:62},opts.blade)});
    }});
    const castDistance=Number.isFinite(z.castX)&&Number.isFinite(z.castY)?Math.hypot(z.castX-z.x,z.castY-z.y):0;
    const drawn=paintPixelEffect(ctx,0,0,reach+castDistance,paint);
    if(!drawn)warnMissingLook(z);
    ctx.restore();
  }
  if(foreground)return;
  for(const w of sz.walls||[]){
    if(w.left-elapsed<0)continue;
    const age=(w.age||0)+elapsed;
    let wx=w.x,wy=w.y,wlen=w.length;
    if(w.emergeMs>0&&w.ox!=null){
      const u=Math.max(0,Math.min(1,age/w.emergeMs)),ease=1-(1-u)*(1-u);
      const curOff=(w.off||0)*ease;
      wlen=(w.fullLen||w.length)*(.35+.65*ease);
      const nx=Math.sin(w.angle),ny=-Math.cos(w.angle);
      const cx=w.ox+nx*curOff,cy=w.oy+ny*curOff;
      wx=cx-Math.cos(w.angle)*wlen/2;wy=cy-Math.sin(w.angle)*wlen/2;
    }
    if(w.vx||w.vy){const ahead=Math.min(elapsed,w.left);wx+=(w.vx||0)*ahead;wy+=(w.vy||0)*ahead;}
    if(w.citadel){
      const {x,y,r}=w.citadel,[cx,cy]=screen(x,y);
      const alpha=.48*Math.min(1,age/Math.max(1,w.emergeMs||0),(w.left-elapsed)/230);
      paintPixelEffect(ctx,cx,cy,r+12,pixels=>{
        paintProcessedEffect(pixels,'wallCitadelBoundary',0,0,r*96/45,age,{reduced,alpha});
      });
    }
    const [x,y]=screen(wx,wy);
    const wallSkin=w.owner===hero.id?activeSwordEffects().cut:undefined;
    paintPixelEffect(ctx,x,y,wlen+w.width+35,pixels=>{
      pixels.rotate(w.angle);
      if(w.launched&&wlen>0){
        const artSize=wlen*96/88;
        pixels.save();if(wallSkin&&!w.burn)pixels.filter=wallSkin.sheetFilter;pixels.translate(wlen/2,0);pixels.scale(1,w.width/(artSize*14/96));
        const drawn=paintProcessedEffect(pixels,'flyingSwordWall',0,0,artSize,age,{
          reduced,alpha:Math.min(1,(w.left-elapsed)/180),
        });
        pixels.restore();
        if(drawn)return;
      }
      skillZoneFx.wall(pixels,wlen,w.width,w.left-elapsed,reduced,age,w.burn,w.frost,paintProcessedEffect,wallSkin);
      if(wallSkin&&!w.burn&&!w.frost&&drawState.activeSkinId==='skin_gilded_aegis')drawAegisShields(pixels,wlen,w.width,Math.min(1,(w.left-elapsed)/180,age/150));
    });
  }
  for(const ally of sz.tamedVariants||[]){
    if(ally.left<=elapsed)continue;
    const ahead=Math.min(100,elapsed)/1000;
    drawEnemy(ctx,{...ally,x:ally.x+(ally.vx||0)*ahead,y:ally.y+(ally.vy||0)*ahead},me,size,time,reduced);
  }
  for(const d of sz.decoys||[]){
    const left=d.left-elapsed;
    if(left<0)continue;
    const [x,y]=screen(d.x+(d.vx||0)*Math.min(elapsed,150),d.y+(d.vy||0)*Math.min(elapsed,150));
    const fade=Math.min(1,left/220),prog=d.hpmax?Math.max(0,Math.min(1,(d.hp||0)/d.hpmax)):Math.max(0,Math.min(1,left/2500));
    ctx.save();ctx.translate(x,y);ctx.globalAlpha*=.82*fade;
    skillZoneFx.isolated(ctx,pixels=>{
      if(!reduced){
        for(let i=0;i<2;i++){
          const wave=((time/900+i*.5)%1);
          circle(pixels,0,0,28+wave*46,null,`rgba(143,208,255,${.48*(1-wave)})`,1.8);
        }
      }
      if(d.r>40){
        pixels.save();pixels.setLineDash([10,8]);pixels.lineDashOffset=reduced?0:-time/60;
        circle(pixels,0,0,d.r,'rgba(143,208,255,.05)','rgba(165,225,255,.4)',1.5);
        pixels.restore();
      }
      circle(pixels,0,0,29,'rgba(143,208,255,.14)','rgba(165,225,255,.45)',1.5);
      pixels.beginPath();pixels.arc(0,0,29,-Math.PI/2,-Math.PI/2+TAU*prog);pixels.strokeStyle='#b8ebff';pixels.lineWidth=2.5;pixels.stroke();
    });
    if(d.flag&&d.hp>0&&paintProcessedEffect(ctx,'art401',0,-20,64,time,{reduced})){
      ctx.restore();
      continue;
    }
    // 인형 주위를 도는 작은 검(인형 회전 검): 지금 쓰는 검 그림을 작게 돌린다.
    if(d.spin>0&&d.hp>0){
      const a0=reduced?0:time*Math.PI*2/900;
      for(let i=0;i<d.spin;i++){ctx.save();ctx.rotate(a0+i*Math.PI*2/d.spin+Math.PI/2);paintSabre(ctx,14,40,44);ctx.restore();}
    }
    if(!(d.flag||d.mirror)&&sprites.playerDoll?.complete){
      // 행진 골렘: 크기만큼 키우고 돌빛으로 칠한다.
      const dollH=60*(d.size||1),dollW=dollH*(sprites.playerDoll.naturalWidth/sprites.playerDoll.naturalHeight||.75);
      if(d.golem){ctx.save();ctx.filter='sepia(.8) saturate(.55) brightness(.82) contrast(1.15)';}
      sprite(ctx,'playerDoll',-dollW/2,-dollH/2,dollW,dollH);
      if(d.golem)ctx.restore();
    }else drawSpectralKnight(ctx,{r:24,filter:'hue-rotate(165deg) saturate(1.9) brightness(1.45)',glow:'#8fd0ff',chroma:true,scanlines:true,reduced,
      sword:d.flag||d.mirror||d.scarecrow?{angle:-Math.PI/4+(reduced?0:Math.sin(time/240)*.14),w:28,h:84,r:62}:null});
    ctx.restore();
  }
  // Local-only book objects: gates, anchors, garden, banner and causal-knot ghost.
  for(const v of bookVisuals(hero,time)){
    if(['garden','banner'].includes(v.kind)&&(sz.list||[]).some(z=>z.owner===hero.id&&
      (v.kind==='garden'?['timeGarden','sereneGarden'].includes(z.look):z.look==='warBanner')&&z.left>elapsed))continue;
    const [x,y]=screen(v.x,v.y);
    ctx.save();
    if(v.kind==='gate'){circle(ctx,x,y,30,'#c9a8ff33','#c9a8ffdd',2.5);}
    else if(v.kind==='anchor'){ctx.strokeStyle='#9fe3ff';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(x,y-12);ctx.lineTo(x,y+10);ctx.moveTo(x-9,y+4);ctx.quadraticCurveTo(x,y+16,x+9,y+4);ctx.stroke();}
    else if(v.kind==='causalGhost'){
      const [hx,hy]=screen(hero.pos.x,hero.pos.y);
      ctx.save();
      ctx.strokeStyle=v.ready?'rgba(242,193,78,.36)':'rgba(195,155,255,.25)';
      ctx.lineWidth=1.8;ctx.setLineDash([5,6]);
      ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(hx,hy);ctx.stroke();
      ctx.setLineDash([]);
      ctx.translate(x,y);
      circle(ctx,0,0,26,v.ready?'rgba(242,193,78,.14)':'rgba(195,155,255,.1)',v.ready?'rgba(255,216,120,.82)':'rgba(195,155,255,.6)',1.8);
      if(!reduced){
        const hand=time/300;
        ctx.strokeStyle='rgba(255,228,155,.78)';ctx.lineWidth=1.8;
        ctx.beginPath();ctx.moveTo(0,0);ctx.lineTo(Math.cos(hand)*18,Math.sin(hand)*18);ctx.stroke();
      }
      drawSpectralKnight(ctx,{r:22,alpha:v.ready?.7:.45,filter:'hue-rotate(250deg) saturate(2) brightness(1.38)',glow:'#e8c170',chroma:v.ready,reduced});
      ctx.restore();
    }
    else {ctx.setLineDash([4,6]);circle(ctx,x,y,v.r,null,v.kind==='garden'?'#b6f0ff88':'#ffe28a88',1.5);ctx.setLineDash([]);}
    ctx.restore();
  }
}
// Enemy dash afterimages stay in the enemy red/gold family (docs/EFFECT_DESIGN.md 4).
const RUSH_TRAIL_MS=520,RUSH_COLORS=['#ff6a5a','#ffd070','#fff0d8'];
const silhouetteTrails=new Map();
function silhouetteTrail(ctx,key,active,pos,pose,drawW,drawH,origin,time,reduced,{ms,colors,alpha}){
  let trail=silhouetteTrails.get(key);
  if(active){
    if(!trail)silhouetteTrails.set(key,trail=[]);
    const last=trail[trail.length-1];
    if(!last||time-last.t>=28)trail.push({x:pos.x,y:pos.y,t:time,pose});
  }
  if(!trail)return;
  while(trail.length&&time-trail[0].t>ms)trail.shift();
  if(!trail.length){silhouetteTrails.delete(key);return;}
  if(reduced)return;
  let reach=0;
  for(const p of trail)reach=Math.max(reach,Math.hypot(p.x-pos.x,p.y-pos.y));
  paintPixelEffect(ctx,origin.x+pos.x,origin.y+pos.y,reach+Math.max(drawW,drawH)/2+3,pixels=>{
    trail.forEach((p,i)=>{
      const age=(time-p.t)/ms;
      if(age<.04)return;
      pixels.save();
      pixels.globalAlpha=Math.max(0,(1-age))*alpha;
      pixels.translate(p.x-pos.x,p.y-pos.y);
      if(p.pose.flip)pixels.scale(-1,1);
      spriteSilhouette(pixels,p.pose.key,-drawW/2,-drawH/2,drawW,drawH,colors[i%colors.length],p.pose.frame,p.pose.frames);
      pixels.restore();
    });
  });
}
function drawRushTrail(ctx,e,me,size,time,reduced,bodyPose){
  const drawn=enemySpriteExtent('swordsaint',e.r);
  silhouetteTrail(ctx,e.id,e.phase==='dash',e,bodyPose||{key:'swordsaint'},drawn*2,drawn*2,{x:size.width/2-me.pos.x,y:size.height/2-me.pos.y},time,reduced,
    {ms:RUSH_TRAIL_MS,colors:RUSH_COLORS,alpha:.55});
}
// Upright dashers leave a fading red afterimage of their own sprite.
const DASH_TRAIL={duelist:e=>e.phase==='dash',gatekeeper:e=>e.phase==='enrageDash'||e.phase==='guardRush',
  chick:e=>e.phase==='lunge',
  sculptor:e=>e.phase==='pushDash'};
function drawDashTrail(ctx,e,art,me,size,time,reduced,bodyPose){
  const active=DASH_TRAIL[e.type];
  if(!active)return;
  const drawn=enemySpriteExtent(art,e.r);
  silhouetteTrail(ctx,`dash:${e.id}`,active(e),e,bodyPose||{key:sprites[art]?art:'enemy'},drawn*2,drawn*2,
    {x:size.width/2-me.pos.x,y:size.height/2-me.pos.y},time,reduced,{ms:320,colors:RUSH_COLORS,alpha:.4});
}
function drawThunderLedgerMark(ctx,x,y,r,time,reduced,ready){
  const base=Math.max(12,Math.min(34,(r||20)*.62));
  const pulse=reduced?1:ready?.92+.16*Math.sin(time/95):.85+.06*Math.sin(time/180);
  const s=base*(ready?pulse:.62*pulse),rot=reduced?0:time/(ready?750:1400);
  ctx.save();ctx.translate(x,y);ctx.globalAlpha*=ready?.95:.48;
  const glow=ctx.createRadialGradient(0,0,1,0,0,s*1.25);
  glow.addColorStop(0,ready?'rgba(240,248,255,.7)':'rgba(195,168,255,.4)');
  glow.addColorStop(.45,ready?'rgba(185,150,255,.42)':'rgba(165,130,245,.18)');
  glow.addColorStop(1,'rgba(185,150,255,0)');
  ctx.fillStyle=glow;ctx.beginPath();ctx.arc(0,0,s*1.25,0,TAU);ctx.fill();
  const star=(len,w,angle,fill)=>{
    ctx.save();ctx.rotate(angle);ctx.fillStyle=fill;ctx.beginPath();
    ctx.moveTo(0,-len);ctx.quadraticCurveTo(w*.45,-w*.45,len,0);
    ctx.quadraticCurveTo(w*.45,w*.45,0,len);ctx.quadraticCurveTo(-w*.45,w*.45,-len,0);
    ctx.quadraticCurveTo(-w*.45,-w*.45,0,-len);ctx.closePath();ctx.fill();ctx.restore();
  };
  star(s*.72,s*.22,Math.PI/4+rot,'rgba(185,150,255,.82)');
  star(s,s*.24,rot*.35,ready?'#d9c4ff':'#b794ff');
  star(s*.62,s*.14,rot*.35,'#f7fbff');
  if(ready&&!reduced){
    for(let i=0;i<3;i++){
      const a=rot*2.2+i*TAU/3,dist=s*(.78+.16*Math.sin(time/110+i*2.1));
      ctx.fillStyle=i%2?'#eef8ff':'#d4b8ff';
      ctx.beginPath();ctx.arc(Math.cos(a)*dist,Math.sin(a)*dist,Math.max(1.6,s*.09),0,TAU);ctx.fill();
    }
  }
  ctx.restore();
}
function drawEnemyMarks(ctx,e,x,y,time,reduced,statusTime){
  const marks=[];
  if(e.sealLeft>0)marks.push(['bloodSealAnimation',32,e.sealAt!=null?statusTime-e.sealAt:210,'bloodSeal']);
  if(e.execMarkUntil>statusTime)marks.push(['executionerEyeMark',27,time]);
  if(drawState.casinoBlackjack&&e.tier!=='boss'&&e.hp>0&&e.hp<=e.hpmax*0.3)marks.push(['casinoBlackjackMark',26,0]);
  if(e.electrifiedUntil>statusTime)marks.push(['electrifiedMark',24,time]);
  if(e.magnetizedLeft>0)marks.push(['magnetMark',25,time]);
  if(e.guardBrokenLeft>0||e.bossStaggerLeft>0)marks.push(['staggerMark',28,e.staggerAge||0]);
  if(e.infightingLeft>0)marks.push(['infightingMark',25,time]);
  if(e.commandMarked)marks.push(['summonerCommandMark',26,0]);
  if(e.pinLeft>0)marks.push(['stakePinMark',26,time,'stakePinFallback']);
  const dashMark=e.dashMarkUntil>statusTime;
  const pe=e.painEcho;
  if(marks.length||dashMark||pe){
    paintPixelEffect(ctx,x,y-e.r-15,Math.max(62,marks.length*12+24),pixels=>{
      paintEnemyMarks(pixels,marks,dashMark,time,reduced);
      if(pe)paintPainEchoMarks(pixels,pe,marks.length||dashMark?-22:0,statusTime,time,reduced);
    });
  }
  return marks.length>0||dashMark||!!pe;
}
function paintEnemyMarks(ctx,marks,dashMark,time,reduced){
  for(let i=0;i<marks.length;i++){
    const [key,extent,age,fallback]=marks[i],mx=(i-(marks.length-1)/2)*23;
    if(!paintProcessedEffect(ctx,key,mx,0,extent,age,{reduced})&&fallback){
      if(fallback==='stakePinFallback'){
        ctx.save();ctx.translate(mx,0);
        ctx.fillStyle='#cbd5e1';ctx.strokeStyle='#1e293b';ctx.lineWidth=1.5;
        ctx.beginPath();ctx.moveTo(-2,-8);ctx.lineTo(2,-8);ctx.lineTo(1,3);ctx.lineTo(0,9);ctx.lineTo(-1,3);ctx.closePath();ctx.fill();ctx.stroke();
        ctx.fillStyle='#f59e0b';ctx.fillRect(-5,-10,10,3);ctx.strokeRect(-5,-10,10,3);
        ctx.restore();
      }else{
        paintProcessedEffect(ctx,fallback,mx,0,extent);
      }
    }
  }
  if(dashMark){
    const k=reduced?1:1+.12*Math.sin(time/120);
    ctx.save();ctx.translate(0,marks.length?-21:0);ctx.scale(k,k);
    ctx.beginPath();ctx.moveTo(0,-8);ctx.lineTo(7,0);ctx.lineTo(0,8);ctx.lineTo(-7,0);ctx.closePath();
    ctx.fillStyle='rgba(150,220,255,.35)';ctx.fill();ctx.lineWidth=2;ctx.strokeStyle='rgba(215,245,255,.95)';ctx.stroke();
    ctx.restore();
  }
}
function paintPainEchoMarks(ctx,pe,baseY,statusTime,time,reduced){
  const total=pe.total||5,done=pe.done||0;
  const appear=reduced?1:Math.min(1,Math.max(.35,(statusTime-(pe.born||statusTime))/140));
  const size=appear*1.2;
  const pAge=pe.plungeAt?statusTime-pe.plungeAt:-1;
  for(let i=0;i<total;i++){
    const offset=i-(total-1)/2;
    const sx=offset*12.5;
    const plungingNow=!reduced&&i===pe.plungeIdx&&pAge>=0&&pAge<220;
    const spent=i<done&&!plungingNow,isNext=i===done,isLast=i===total-1;
    const left=pe.nextAt?(pe.nextAt-statusTime):9999;
    let dx=0,dy=0,angle=0,plunge=0,alpha=spent?.22:1;
    if(plungingNow){
      const p=pAge/220,ease=1-(1-p)*(1-p);
      plunge=1;
      angle=offset*.25;
      dx=-offset*8*ease;
      dy=-4+26*ease;
      alpha=1-p*.75;
    }else if(!reduced&&isNext&&left<260){
      const aim=offset*.25;
      if(left>=110){
        const u=1-(left-110)/150;
        const ease=1-(1-u)*(1-u);
        dy=-6*ease;
        angle=aim*ease;
      }else{
        const p=1-Math.max(0,left)/110;
        plunge=p*p;
        angle=aim;
        dx=-offset*4*plunge;
        dy=-6+22*plunge;
      }
    }
    const bob=reduced||spent||plungingNow||(isNext&&left<260)?0:Math.sin(time/120+i*1.1)*1.3;
    const sy=baseY+bob+dy;
    ctx.save();
    ctx.translate(sx+dx,sy);
    ctx.rotate(angle);
    ctx.scale(size,size);
    ctx.globalAlpha=alpha;
    if(plunge>0){
      ctx.strokeStyle=isLast?'rgba(253,224,71,.85)':'rgba(251,113,133,.85)';
      ctx.lineWidth=2.2;
      ctx.beginPath();ctx.moveTo(0,-22);ctx.lineTo(0,-9);ctx.stroke();
    }
    // Downward-pointing sword mark (3rd sword in gold)
    ctx.fillStyle=spent?'#64748b':(isLast?'#fef08a':'#f8fafc');
    ctx.strokeStyle='#0f172a';
    ctx.lineWidth=1.4;
    ctx.beginPath();
    ctx.moveTo(-2,-5);ctx.lineTo(2,-5);ctx.lineTo(2,4);ctx.lineTo(0,10);ctx.lineTo(-2,4);
    ctx.closePath();
    ctx.fill();ctx.stroke();
    ctx.fillStyle=spent?'#475569':(isLast?'#f59e0b':'#fb7185');
    ctx.fillRect(-4.5,-7,9,2.5);
    ctx.fillRect(-1.2,-10.5,2.4,3.5);
    ctx.restore();
  }
}
function drawSaintSwordEffect(ctx,e,blade,age,reduced,primary,layer='over'){
  if(!Number.isFinite(age)||age<0)return;
  const opts={reduced};
  ctx.save();ctx.rotate(blade.heading+Math.PI/2);
  if(layer==='over'&&e.phase==='reverseStrike'&&age<effectArt.saintReverse.duration){
    paintProcessedEffect(ctx,'saintReverse',0,-blade.radius-blade.length*.35,blade.length*1.6,age,opts);
  }else if(layer==='under'&&primary&&e.phase==='recover'&&age<effectArt.saintThrust.duration){
    const tip=blade.radius+blade.length/2;
    paintProcessedEffect(ctx,'saintThrust',0,-tip*.55,tip,age,{...opts,angle:-Math.PI/2,height:tip/4});
  }
  ctx.restore();
}
// Matches THEME_TUNING.lancer.heldLength in backend bestiary.js (the held spear's hit segment).
const LANCER_HELD_REACH=123;
// 막간 환영: a faint thread from each phantom to the real maestro shows the three are one body.
function drawPhantomLink(ctx,e,me,size,time,reduced){
  const owner=(drawState.lastEnemyList||[]).find(o=>o.type==='maestro'&&!o.maestroPhantom);
  if(!owner)return;
  const ox=size.width/2+owner.x-me.pos.x,oy=size.height/2+owner.y-me.pos.y;
  const x=size.width/2+e.x-me.pos.x,y=size.height/2+e.y-me.pos.y;
  ctx.save();
  ctx.globalAlpha=reduced?.45:.32+.14*Math.sin(time/200);
  ctx.strokeStyle='#d9b8ff';ctx.lineWidth=2;ctx.setLineDash([8,6]);
  ctx.lineDashOffset=reduced?0:-time/40;
  ctx.beginPath();ctx.moveTo(ox,oy);ctx.lineTo(x,y);ctx.stroke();
  ctx.restore();
}
const MASK_SWAP_TRAVEL=.64;
function traceMaskStrand(ctx,length,steps,time,wave,from=0,to=1){
  const start=from*steps,end=to*steps;
  const height=i=>wave*Math.sin(i/steps*length/22-time/140)*Math.sin(i/steps*Math.PI);
  ctx.beginPath();
  for(let i=Math.floor(start);i<=Math.ceil(end);i++){
    const point=Math.max(start,Math.min(end,i)),sample=Math.floor(point);
    // Interpolate clipped ends on the same segments as the full strand.
    const y=point===sample?height(sample):height(sample)*(sample+1-point)+height(sample+1)*(point-sample);
    const x=point/steps*length;
    if(i<=start)ctx.moveTo(x,y);else ctx.lineTo(x,y);
  }
}
function drawMaskLink(ctx,ax,ay,bx,by,time,reduced,swap){
  const dx=bx-ax,dy=by-ay,length=Math.hypot(dx,dy);
  if(length<8)return;
  const steps=reduced?1:Math.min(24,Math.max(6,Math.ceil(length/20)));
  const wave=reduced?0:3+6*swap;
  ctx.save();ctx.translate(ax,ay);ctx.rotate(Math.atan2(dy,dx));
  ctx.lineCap='round';ctx.lineJoin='round';
  const alpha=ctx.globalAlpha;
  ctx.globalAlpha=alpha*(.24+.42*swap);
  ctx.lineWidth=1.5+swap;ctx.strokeStyle=swap>0?'#cd87fd':'#b2a2d8';
  traceMaskStrand(ctx,length,steps,time,wave);
  ctx.stroke();
  if(!reduced&&swap===0){
    ctx.strokeStyle='#a187c0';
    traceMaskStrand(ctx,length,steps,time,-wave);
    ctx.stroke();
  }
  if(swap>0){
    if(reduced){
      ctx.strokeStyle='#bb65f8';ctx.lineWidth=5;
      ctx.globalAlpha=alpha*swap*.8;ctx.stroke();
    }else{
      const head=Math.min(1,(1-swap)/MASK_SWAP_TRAVEL);
      const fade=Math.min(1,swap/(1-MASK_SWAP_TRAVEL));
      const tail=head-Math.min(150/length,.54)*fade;
      const gradient=ctx.createLinearGradient(tail*length,0,head*length,0);
      gradient.addColorStop(0,'#8d24fc00');
      gradient.addColorStop(.4,'#b345ff');
      gradient.addColorStop(.78,'#d67dff');
      gradient.addColorStop(1,'#f1cbff');
      traceMaskStrand(ctx,length,steps,time,wave,Math.max(0,tail),head);
      ctx.strokeStyle=gradient;
      ctx.globalAlpha=alpha*fade*.36;ctx.lineWidth=24;ctx.stroke();
      ctx.globalAlpha=alpha*fade;ctx.lineWidth=10;ctx.stroke();
    }
  }
  ctx.restore();
}
function drawMaskSwapImpact(ctx,e,reduced){
  if(e.maskRole!=='core'||!(e.maskSwap>0)||e.maskSwap>1-MASK_SWAP_TRAVEL)return;
  const fade=e.maskSwap/(1-MASK_SWAP_TRAVEL),y=-e.r*.5;
  const radius=reduced?9:6+8*fade;
  ctx.save();ctx.globalAlpha*=fade;
  const glow=ctx.createRadialGradient(0,y,0,0,y,radius);
  glow.addColorStop(0,'#edc5ff');glow.addColorStop(.38,'#bb52ff');glow.addColorStop(1,'#9e29ff00');
  circle(ctx,0,y,radius,glow);
  circle(ctx,0,y,2.5,'#f0caff');
  ctx.restore();
}
function drawMaskDashArrow(ctx,e){
  if(!(e.maskDashWarnLeft>0)||!Number.isFinite(e.maskDashToX)||!Number.isFinite(e.maskDashToY))return;
  const dx=e.maskDashToX-e.x,dy=e.maskDashToY-e.y,length=Math.hypot(dx,dy),start=e.r*.65;
  if(length<start+10)return;
  paintPixelEffect(ctx,0,0,length+e.r*2,pixels=>{
    pixels.rotate(Math.atan2(dy,dx));
    pixels.translate(start,0);
    pixels.globalAlpha*=.85;
    arrowPath(pixels,length-start,e.r*1.8);
    pixels.setLineDash([8,7]);
    pixels.strokeStyle='#bb80ed';pixels.lineWidth=2.5;pixels.stroke();
  });
}
function drawMaskDashTrail(ctx,e,time){
  if(e.maskSwap>0){maskDashTrails.delete(e.id);return;}
  let trail=maskDashTrails.get(e.id);
  if(e.maskDashLeft>0&&!(e.maskDashWarnLeft>0)){
    if(!trail){trail=[];maskDashTrails.set(e.id,trail);}
    const last=trail[trail.length-1];
    if(!last||Math.hypot(e.x-last.x,e.y-last.y)>=6)trail.push({x:e.x,y:e.y,t:time});
  }
  if(!trail)return;
  while(trail.length&&(trail.length>10||time-trail[0].t>=ghostTrailFx.lifetime))trail.shift();
  if(!trail.length)maskDashTrails.delete(e.id);
  if(trail.length<2)return;
  const fade=1-(time-trail[trail.length-1].t)/ghostTrailFx.lifetime;
  ctx.save();ctx.globalAlpha*=fade;ctx.lineCap='round';ctx.lineJoin='round';
  ctx.beginPath();ctx.moveTo(trail[0].x-e.x,trail[0].y-e.y);
  for(let i=1;i<trail.length;i++)ctx.lineTo(trail[i].x-e.x,trail[i].y-e.y);
  ctx.lineWidth=e.r*.8;ctx.strokeStyle='#874ac344';ctx.stroke();
  ctx.lineWidth=e.r*.23;ctx.strokeStyle='#c88cf1aa';ctx.stroke();
  ctx.restore();
}
function drawMaskGroup(ctx,e,x,y,time,reduced){
  if(!e.maskRole)return;
  ctx.save();ctx.translate(x,y);
  for(let i=0;i<drawState.renderEnemies.length;i++){
    const o=drawState.renderEnemies[i];
    if(o.maskLinkId!==e.maskLinkId||!(o.hp>0)||String(o.id)<=String(e.id))continue;
    const ax=0,ay=-e.r*.5,bx=o.x-e.x,by=o.y-e.y-o.r*.5;
    const strength=Math.min(e.maskSwap||0,o.maskSwap||0);
    // After the swap, the decoy occupies the former core position.
    if(strength>0&&e.maskRole==='core')drawMaskLink(ctx,bx,by,ax,ay,time,reduced,strength);
    else drawMaskLink(ctx,ax,ay,bx,by,time,reduced,strength);
  }
  if(!reduced)drawMaskDashTrail(ctx,e,time);
  drawMaskDashArrow(ctx,e);
  ctx.restore();
}
const DECOY_MISS_STREAKS=[
  {x:-.66,y:-.41,length:.29,width:1.25,lifetime:.64},
  {x:-.36,y:.12,length:.82,width:2,lifetime:1},
  {x:-.12,y:-.85,length:.43,width:1.5,lifetime:.86},
  {x:.31,y:-.54,length:.91,width:1.75,lifetime:.76},
  {x:.53,y:.23,length:.24,width:1.25,lifetime:.52},
];
function drawDecoyMiss(ctx,r,fade,reduced){
  if(fade===0)return;
  const progress=1-fade;
  const rise=reduced?0:progress*r*.3;
  ctx.save();
  const alpha=ctx.globalAlpha;
  ctx.strokeStyle='#c08ce8';
  for(const streak of DECOY_MISS_STREAKS){
    const opacity=reduced?fade:1-progress/streak.lifetime;
    if(opacity<=0)continue;
    const x=streak.x*r,y=streak.y*r-rise;
    ctx.globalAlpha=alpha*opacity*.85;
    ctx.lineWidth=streak.width;
    ctx.beginPath();
    ctx.moveTo(x,y);ctx.lineTo(x,y+streak.length*r);
    ctx.stroke();
  }
  ctx.restore();
}
function drawSplitProtection(ctx,e,reduced){
  if(!(e.splitInvulnLeft>0))return;
  const r=e.r+5,heading=e.splitKickAngle||0;
  ctx.save();ctx.rotate(heading);ctx.strokeStyle='#aee9fd';ctx.lineWidth=2;
  for(const a of [-1.35,1.35]){
    ctx.beginPath();ctx.arc(0,0,r,a-.42,a+.42);ctx.stroke();
    if(!reduced){
      ctx.beginPath();ctx.moveTo(-r*.6,Math.sin(a)*r*.52);ctx.lineTo(-r*1.9,Math.sin(a)*r*.61);ctx.stroke();
    }
  }
  ctx.restore();
}
// Golden enemies blink faster and thinner over their last moments while gold pixel streaks rise,
// so the escape reads before the body vanishes (the server removes it silently at goldLeft 0).
const GOLDEN_FADE_MS=2000;
function drawEnemy(ctx, raw, me, size, time, reduced, debuffNow=Date.now(), hero=null, showBladeHitboxes=false) {
  const left=raw.variant==='golden'&&!raw.tamed&&Number.isFinite(raw.goldLeft)?raw.goldLeft:Infinity;
  if(!(left<GOLDEN_FADE_MS)){drawEnemyBody(ctx,raw,me,size,time,reduced,debuffNow,hero,showBladeHitboxes);return;}
  const fade=Math.max(0,Math.min(1,1-left/GOLDEN_FADE_MS));
  const period=240-170*fade,shown=reduced?fade<.85:left>220&&(time%period)/period<.78-.55*fade;
  if(shown)drawEnemyBody(ctx,raw,me,size,time,reduced,debuffNow,hero,showBladeHitboxes);
  drawGoldenFadeColumns(ctx,raw,size.width/2+raw.x-me.pos.x,size.height/2+raw.y-me.pos.y,fade,time,reduced);
}
function drawGoldenFadeColumns(ctx,e,x,y,fade,time,reduced){
  const r=Math.max(14,e.r||18),seed=variantSeed(e),count=3+Math.round(fade*6);
  ctx.save();
  for(let i=0;i<count;i++){
    const h=((seed*37+i*53)%97)/97;
    const cx=Math.round(x+(h*2-1)*r*1.05);
    const rise=reduced?.5:((time/(520-180*fade)+h*3.1+i*.37)%1);
    const len=Math.round(10+r*(.6+fade*1.1)*(.5+h*.5));
    const top=Math.round(y+r*.7-rise*(r*1.6+len));
    const a=(1-rise)*(.45+.55*fade);
    ctx.globalAlpha=a*.55;ctx.fillStyle='#b8860b';ctx.fillRect(cx,top,2,len);
    ctx.globalAlpha=a;ctx.fillStyle='#ffd45a';ctx.fillRect(cx,top,2,Math.max(2,Math.round(len*.45)));
    ctx.fillStyle='#fff6c8';ctx.fillRect(cx,top,2,2);
  }
  ctx.restore();
}
// Fist position per frame in the 48x64 cells of the pendulum sheets. The swing itself is drawn with its hazard.
const PENDULUM_HANDS={
  'enemy-sheet:pendulumWalk':[[6,35],[8,34],[13,34],[12,34],[8,35],[12,31]],
  'enemy-sheet:pendulumAxeSweep':[[7,25],[7,25],[7,25],[7,25],[8,31],[7,25]],
};
// Drawn before the body so the fist closes over the shaft. `half` is half the drawn height of the body cell.
function drawPendulumHeldAxe(ctx,e,key,frame,half,time,reduced,now,alpha=1){
  const hand=PENDULUM_HANDS[key]?.[frame];
  if(!hand||e.phase==='windup'||e.phase==='active')return;
  if(e.phase==='recover'&&!reduced)alpha*=Math.min(1,enemyPhaseAge(e,now)/160);
  if(alpha<=0)return;
  const {frames,frameMs}=enemyWeaponArt.pendulum,unit=half/32,px=e.r*.029;
  ctx.save();
  ctx.globalAlpha*=alpha;
  ctx.translate((hand[0]-24)*unit,(hand[1]-32)*unit);
  ctx.rotate(-14*Math.PI/180);ctx.scale(-1,1);
  // The fist grips row 78 of the 48x112 axe cell, on the shaft at x=20.5.
  withWeaponVariant(ctx,e.variant,()=>sprite(ctx,'enemy-weapon:pendulum',-20.5*px,-78*px,48*px,112*px,
    reduced?0:Math.floor(time/frameMs)%frames,frames),false);
  drawWeaponVariantFx(ctx,e.variant,0,-61*px,31*px,9.6*px,time,reduced,variantSeed(e));
  ctx.restore();
}
function drawEnemyBody(ctx, raw, me, size, time, reduced, debuffNow=Date.now(), hero=null, showBladeHitboxes=false) {
  const e = enemyPose(raw, time);
  const chargeTint=e.type==='spitter'?spitterTint(e,time,reduced):0;
  const x = size.width/2 + e.x - me.pos.x, y = size.height/2 + e.y - me.pos.y;
  // Canvas ignores a non-finite translation and would draw the body at the origin.
  if (!Number.isFinite(x) || !Number.isFinite(y)) return;
  const offscreen=x<-400||x>size.width+400||y<-400||y>size.height+400;
  const art=enemyArtKey(e);
  if(e.spawnUntil>debuffNow){
    if(offscreen)return;
    enemySprites();
    if(!sprites[art]){const sp=createEnemySprite(art);if(sp)sprites[art]=sp;}
    const {key,frame,frames}=enemySheetPose(e,art,e.spawnAt,true,e.spawnAt)||{key:sprites[art]?art:'enemy'};
    const spinner=e.type==='spinner';
    const drawn=enemySpriteExtent(art,e.r);
    const clockhandSheet=art==='clockhand'&&frames>1;
    const bodyDrawn=clockhandSheet?drawn*(key==='enemy-sheet:clockhandTickSlash'?36/52:36/55):drawn*(PENDULUM_SHEET_SCALE[key]||1);
    const height=spinner?e.r*2+12:bodyDrawn*2;
    const width=spinner?height*.8125:height;
    const bodyX=-width/2-(key==='duelist'?width*.11:0);
    const bodyY=-height/2-(art==='pendulum'&&!PENDULUM_SHEET_SCALE[key]?PENDULUM_BODY_LIFT*drawn:0);
    ctx.save();ctx.translate(x,y);
    if(!spinner&&!UPRIGHT_ENEMIES.has(e.type)&&e.type!=='flea'&&e.type!=='egg'&&e.type!=='resobell'){
      const facing=e.variant==='shield'||e.secondVariant==='shield'?e.shieldAngle??e.facing:e.facing;
      ctx.rotate((facing??-Math.PI/2)+(e.type==='cannon'?Math.PI/5:Math.PI/2));
    }
    ctx.filter=VARIANT_FILTER[e.variant]||'none';
    if(art==='pendulum')drawPendulumHeldAxe(ctx,e,key,frame,height/2,time,reduced,debuffNow,Math.max(0,((debuffNow-e.spawnAt)/(e.spawnUntil-e.spawnAt)-.68)/.32));
    drawSummoningSprite(ctx,e,debuffNow,reduced,key,bodyX,bodyY,width,height,frame,frames);
    ctx.restore();
    return;
  }
  reduced=reduced||e.spawnReadyAt>debuffNow;
  if(offscreen&&e.type!=='swordsaint'){
    if(e.variant==='rift'){
      ctx.save();ctx.translate(x,y);drawVariantBack(ctx,e,time,reduced);ctx.restore();
    }
    return;
  }
  trackEnemyMotion(e,debuffNow,reduced);
  const bodyPose=enemySheetPose(e,art,time,reduced,debuffNow);
  if (e.type === 'swordsaint') drawRushTrail(ctx, e, me, size, time, reduced,bodyPose);
  else drawDashTrail(ctx,e,art,me,size,time,reduced,bodyPose);
  if(offscreen)return;
  if(e.maestroPhantom)drawPhantomLink(ctx,e,me,size,time,reduced);
  drawMaskGroup(ctx,e,x,y,time,reduced);
  if(e.type==='gatekeeper'&&e.phase==='core'){
    ctx.save();ctx.translate(x,y);
    const pulse=reduced?1:.93+.07*Math.sin(time/120),r=e.r*pulse;
    const coreImg=sprites.gatekeeperCore,coreH=r*2.1,coreW=coreH*(coreImg.naturalWidth/coreImg.naturalHeight||.86);
    sprite(ctx,'gatekeeperCore',-coreW/2,-coreH/2,coreW,coreH);
    ctx.fillStyle='#212838';ctx.fillRect(-r,r+8,r*2,4);
    drawHealthFill(ctx,e.id,-r,r+8,r*2,4,e.hp,e.hpmax,'#d2e5fc',time,reduced,e.debuffs?.dotDamage);ctx.restore();
    return;
  }
  if((e.shadow||e.type==='maestro')&&!e.noShadow){
    ctx.save();ctx.fillStyle='#101219b8';ctx.beginPath();
    ctx.ellipse(x,y+e.r*.68,e.r*.82,e.r*.31,0,0,TAU);ctx.fill();ctx.restore();
  }
  if(e.debuffs){
    ctx.save();ctx.translate(x,y);
    drawPixelGroundStatus(ctx,e.debuffs,debuffNow,time,reduced,{feet:Math.min(e.r+6,enemySpriteExtent(art,e.r)*.75+5),radius:Math.max(10,Math.min(enemySpriteExtent(art,e.r)*.82+8,58)-8)});
    ctx.restore();
  }
  if(e.tier==='boss'&&e.armor>1){
    ctx.save();
    ctx.strokeStyle='#ffd88a';ctx.lineWidth=2;
    ctx.globalAlpha=reduced?.82:.69+.13*Math.sin(time/155);
    ctx.beginPath();ctx.ellipse(x,y+e.r*.62,e.r+9,e.r*.44,0,0,TAU);ctx.stroke();
    ctx.restore();
  }
  const tether=raw.tether||e.tether;
  if(tether){
    const anchor=followAnchor(raw.tetherBy||e.tetherBy,hero,me)||(hero&&hero.pos)||me.pos;
    const ax=size.width/2+anchor.x-me.pos.x,ay=size.height/2+anchor.y-me.pos.y;
    const hammer=tether==='hammer';
    const distance=Math.hypot(x-ax,y-ay),angle=Math.atan2(y-ay,x-ax);
    ctx.save();
    ctx.lineCap='round';
    if(hammer){
      if(distance>0)paintPixelEffect(ctx,ax,ay,distance*1.23,pixels=>{
        pixels.beginPath();pixels.moveTo(0,0);
        pixels.arc(0,0,distance*1.22,angle-1.2,angle);
        pixels.closePath();pixels.clip();pixels.rotate(angle);
        paintProcessedEffect(pixels,'hammerOrbit',0,0,distance*96/44,time,{reduced,alpha:.7});
      });
      ctx.strokeStyle='rgba(75,85,100,.85)';
      ctx.lineWidth=5;
      ctx.beginPath();ctx.moveTo(ax,ay);ctx.lineTo(x,y);ctx.stroke();
      ctx.strokeStyle='rgba(195,212,230,.95)';
      ctx.lineWidth=2.5;
      ctx.setLineDash([7,5]);
      ctx.beginPath();ctx.moveTo(ax,ay);ctx.lineTo(x,y);ctx.stroke();
    }else if(distance>0){
      const drawn=paintPixelEffect(ctx,(ax+x)/2,(ay+y)/2,distance/2+20,pixels=>{
        const artSize=distance*96/90;
        pixels.rotate(angle);pixels.scale(1,Math.min(1,14/(artSize*22/96)));
        return paintProcessedEffect(pixels,'yoyoTether',0,0,artSize,time,{reduced});
      });
      if(!drawn){
        ctx.strokeStyle='rgba(220,244,255,.92)';
        ctx.lineWidth=1.8;
        ctx.beginPath();ctx.moveTo(ax,ay);ctx.lineTo(x,y);ctx.stroke();
      }
    }
    ctx.restore();
  }
  const vulnerable=e.armor>1||e.phase==='core';
  const isVariant=hasEnemyVariant(e);
  // Segments share the head's health, so they show the head's burn/freeze/etc. too.
  const debuffs=e.type==='segment'&&e.parentId?renderEnemyById.get(e.parentId)?.debuffs||e.debuffs:e.debuffs;
  const hasMark=drawEnemyMarks(ctx,e,x,y,time,reduced,debuffNow);
  if(e.goldAim&&!drawState.hideEnemyWarnings){
    paintPixelEffect(ctx,x,y,e.r+175,pixels=>{
      pixels.rotate(Math.atan2(e.goldAim.y-e.y,e.goldAim.x-e.x));
      pixels.strokeStyle='#ff8675';pixels.lineWidth=2.5;pixels.setLineDash([7,7]);
      pixels.beginPath();pixels.moveTo(e.r+7,0);pixels.lineTo(e.r+170,0);pixels.stroke();
    });
  }
  if (e.type === 'spinner'&&!e.snowmanLeft) {
    const [sw_r,sw_w,sw_h]=e.spinBlade||SPINNER_BLADE;
    actor(ctx, {id:e.id,pos:{x:e.x,y:e.y},r:e.r,hp:e.hp,hpmax:e.hpmax,variant:e.variant,big:e.big,tamed:e.tamed,fixedFacing:true,speed:{x:e.vx,y:e.vy},sw_angle:e.angle,sw_r,sw_w,sw_h}, false, x, y, time, reduced,{debuffs,debuffNow,vulnerable,hasMark,enemyId:e.id,enemyBody:bodyPose,bladePaint:e.tamed?undefined:variantWeaponPainter('spinner',e.variant)||paintSpinnerSword,bladePaintCurrent:e.tamed?undefined:variantWeaponPainter('spinner',e.variant,variantSeed(e),time,reduced),isVariant,variantEnemy:isVariant?e:null});
    if(e.ledgerUntil>debuffNow)drawThunderLedgerMark(ctx,x,y,e.r,time,reduced,!(e.ledgerCd>debuffNow));
    if(showBladeHitboxes)drawOrbitBladeBounds(ctx,orbitalBladePose(e.type,e,{sw_r,sw_w,sw_h}),x,y);
    return;
  }
  enemySprites();
  if(!sprites[art]){const sp=createEnemySprite(art);if(sp)sprites[art]=sp;}
  // Support links: mender threads, banner aura, herald trumpet.
  const menderLinks=e.linkIds||(e.linkId?[e.linkId]:[]);
  if(menderLinks.length){
    for(const tid of menderLinks){
      const t=renderEnemyById.get(tid);
      if(!t)continue;
      const tx=size.width/2+t.x-me.pos.x,ty=size.height/2+t.y-me.pos.y;
      ctx.save();
      ctx.strokeStyle='#9cf0b8aa';ctx.lineWidth=5;ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(tx,ty);ctx.stroke();
      ctx.strokeStyle='#e4ffec';ctx.setLineDash([5,5]);ctx.lineDashOffset=reduced?0:-time/35;ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(tx,ty);ctx.stroke();
      ctx.setLineDash([]);
      circle(ctx,tx,ty,(t.r||20)+7,'rgba(156,240,184,.14)','#9cf0b8',2);
      ctx.restore();
    }
  }
  const motionAngle=Math.atan2(e.vy||0,e.vx||0);
  if(e.type==='centipede'&&e.phase==='run'){
    paintProcessedEffect(ctx,'centipedeRail',x-Math.cos(motionAngle)*e.r,y-Math.sin(motionAngle)*e.r,e.r*3.2,time,
      {angle:motionAngle,reduced,height:e.r*2.1});
  }else if(e.type==='stormray'&&e.phase==='glide'){
    paintProcessedEffect(ctx,'stormGlide',x-Math.cos(motionAngle)*e.r,y-Math.sin(motionAngle)*e.r,e.r*3.8,time,
      {angle:motionAngle,reduced,height:e.r*2.3,alpha:.85});
  }else if((e.type==='railRavager'&&e.phase==='charge')||(e.type==='railCrawler'&&e.phase==='run')){
    paintProcessedEffect(ctx,'railChargeSparks',x-Math.cos(motionAngle)*e.r,y-Math.sin(motionAngle)*e.r,e.r*2.1,time,
      {angle:motionAngle+Math.PI,reduced});
  }else if(e.type==='galeHunter'&&e.phase==='glide'){
    paintProcessedEffect(ctx,'windWispAnimation',x-Math.cos(motionAngle)*e.r,y-Math.sin(motionAngle)*e.r,e.r*2.4,time,
      {angle:motionAngle,reduced,alpha:.8});
  }
  if(e.prey){
    paintProcessedEffect(ctx,'art399',x,y-e.r-13,25);
  }
  for(let i=0;i<(e.embedded||0);i++){
    const angle=Math.PI+(i-(e.embedded-1)/2)*.34;
    paintProcessedEffect(ctx,'art417',x-Math.cos(angle)*e.r*.88,y-Math.sin(angle)*e.r*.88,24,0,
      {angle,height:10,reduced});
  }
  if(e.type==='gatekeeper'&&e.pairId&&!e.twinB){
    const twin=renderEnemyById.get(e.pairId);
    if(twin){
      ctx.save();ctx.strokeStyle='#9ec6ff66';ctx.setLineDash([6,6]);ctx.lineWidth=2;
      ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(size.width/2+twin.x-me.pos.x,size.height/2+twin.y-me.pos.y);ctx.stroke();
      ctx.setLineDash([]);ctx.restore();
    }
  }
  if(e.type==='banner'||e.type==='bannerFlag'){
    const pulse=reduced?.5:.5+.5*Math.sin(time/220);
    circle(ctx,x,y,e.gateFlag?240:220,`rgba(244,184,106,${.05+.04*pulse})`,`rgba(244,184,106,${.35+.2*pulse})`,2);
  }
  if(e.type==='balloon'&&e.inflate>0){
    // The next balloon swelling above its head; it pops back to nothing when the enemy is hit.
    const s=.25+.75*e.inflate,bx=x,by=y-e.r-16-10*s,wobble=reduced?0:Math.sin(time/140)*.04*e.inflate;
    ctx.save();ctx.strokeStyle='#d6c9b4cc';ctx.lineWidth=1.4;
    ctx.beginPath();ctx.moveTo(x,y-e.r*.6);ctx.lineTo(bx,by+12*s);ctx.stroke();
    ctx.globalAlpha*=.55+.45*e.inflate;
    ctx.translate(bx,by);ctx.scale(s*(1+wobble),s*(1-wobble));
    sprite(ctx,'balloonPart',-15,-24,30,48);
    ctx.restore();
  }
  if(e.type==='balloonPart'&&e.parentId){
    const p=renderEnemyById.get(e.parentId);
    if(p){
      const px=size.width/2+p.x-me.pos.x,py=size.height/2+p.y-me.pos.y;
      const hx=px+(e.side||(x<px?-1:1))*p.r*.85,hy=py-p.r*.25;
      ctx.save();ctx.strokeStyle='#d6c9b4cc';ctx.lineWidth=1.6;
      ctx.beginPath();ctx.moveTo(x,y+e.r*.4);ctx.quadraticCurveTo((x+hx)/2,(y+hy)/2+6,hx,hy);ctx.stroke();
      ctx.restore();
    }
  }
  if(e.type==='shroom'&&e.tpProgress!=null&&e.tpProgress<1&&Number.isFinite(e.tpFromX)&&Number.isFinite(e.tpFromY)){
    const tp=e.tpProgress;
    const ox=size.width/2+e.tpFromX-me.pos.x,oy=size.height/2+e.tpFromY-me.pos.y;
    paintProcessedEffect(ctx,'shroomMist',ox,oy,e.r*2.8,tp*320,{left:(1-tp)*320,reduced});
    paintProcessedEffect(ctx,'shroomMist',x,y,e.r*2.8,tp*320,{left:(1-tp)*320,reduced});
    // Mark the arrival spot while the shroom is still gone.
    if(tp<SHROOM_HIDE&&!drawState.hideEnemyWarnings){
      const k=tp/SHROOM_HIDE;
      paintPixelEffect(ctx,x,y,e.r*1.7+4,pixels=>{
        circle(pixels,0,0,e.r*(1.7-.5*k),`rgba(255,40,40,${.18*(1-k)})`,`rgba(255,60,50,${.9-.4*k})`,3);
      });
    }
  }
  if(e.type==='herald'&&e.phase==='signal'){
    ctx.save();
    const tx=x+e.r*.45,ty=y-e.r*.2;
    for(let i=0;i<3;i++){
      const cyc=((time/520+i/3)%1),rad=8+cyc*42,a=1-cyc;
      ctx.strokeStyle=`rgba(255,216,110,${.85*a})`;ctx.lineWidth=2.5*a+1;
      ctx.beginPath();ctx.arc(tx,ty,rad,-Math.PI*.45,Math.PI*.15);ctx.stroke();
      const nx=tx+Math.cos(-Math.PI*.18+i*.25)*rad,ny=ty+Math.sin(-Math.PI*.18+i*.25)*rad-cyc*10;
      ctx.fillStyle=`rgba(255,230,140,${.95*a})`;ctx.font='bold 14px sans-serif';ctx.textAlign='center';
      ctx.fillText(i%2?'♪':'♫',nx,ny);
    }
    ctx.restore();
  }
  drawEnemyMotionFx(ctx,e.id,x-e.x,y-e.y,debuffNow,'ground');
  ctx.save(); ctx.translate(x,y);
  drawStalkerRibbon(ctx,e,time,reduced);
  const secondVariant=e.secondVariant?{...e,variant:e.secondVariant}:null;
  if(secondVariant)drawVariantBack(ctx,secondVariant,time,reduced);
  const variantFrame=isVariant?drawVariantBack(ctx,e,time,reduced):null;
  const element=ELEMENT_TINT[e.variant];
  const lane=chargeTelegraph(e);
  // Windup only: red arrow to the endpoint. The charge itself draws no lane (the arrow already showed it).
  if(lane && lane.length>.5 && e.phase==='windup'&&!drawState.hideEnemyWarnings){
    paintPixelEffect(ctx,0,0,lane.length+e.r*2,pixels=>{
      pixels.rotate(lane.angle);
      arrowPath(pixels,lane.length+e.r,e.r*1.8);
      pixels.fillStyle=`rgba(${element||'255,95,78'},.18)`;pixels.fill();
      pixels.setLineDash([8,7]);pixels.lineDashOffset=reduced?0:-time/40;
      pixels.strokeStyle=WEAPON_VARIANT_GLOW[e.variant]||'#ff9b87';pixels.lineWidth=2.5;pixels.stroke();
    });
  }
  if(e.type==='bomber'&&e.phase==='fuse'&&!drawState.hideEnemyWarnings){
    // Blast radius indicator pulses until detonation.
    const pulse=reduced?.5:.5+.5*Math.sin(time/60);
    const radius=e.blastRadius??BOMB_RADIUS;
    paintPixelEffect(ctx,0,0,radius+4,pixels=>{
      pixels.setLineDash([8,7]);pixels.lineDashOffset=reduced?0:-time/40;
      circle(pixels,0,0,radius,`rgba(${element||'240,110,70'},${.08+.08*pulse})`,`rgba(${element||'255,150,110'},.65)`,2.5);
    });
  }
  if(e.type==='spitter'&&e.phase==='aim'&&!drawState.hideEnemyWarnings){
    const lineLen=Math.hypot(size.width,size.height)+200;
    const rgb=element||`${Math.round(155+100*chargeTint)},${Math.round(224-129*chargeTint)},${Math.round(127-42*chargeTint)}`;
    paintPixelEffect(ctx,0,0,lineLen+4,pixels=>{
      pixels.rotate(Math.atan2(e.aimY,e.aimX));
      const grad=pixels.createLinearGradient(e.r+4,0,lineLen,0);
      grad.addColorStop(0,`rgba(${rgb},.95)`);
      grad.addColorStop(.25,`rgba(${rgb},.65)`);
      grad.addColorStop(1,`rgba(${rgb},0)`);
      pixels.strokeStyle=grad;pixels.lineWidth=2.5+.6*chargeTint;pixels.setLineDash([7,7]);
      pixels.beginPath();pixels.moveTo(e.r+4,0);pixels.lineTo(lineLen,0);pixels.stroke();
    });
  }
  const recoil=recentRecoilByTarget.get(e.id);
  if(recoil&&!recoil.saberImpact&&!reduced){const kick=Math.sin((time-recoil.born)/150*Math.PI)*5;ctx.translate(recoil.nx*kick,recoil.ny*kick);}
  const airborne=e.airborne||e.type==='balloonPart'||(e.type==='swordsaint'&&(e.slamArc||0)>0)||(e.type==='stormray'&&e.leapArc>0);
  const leapArc=e.type==='flea'||e.type==='stormray'?(e.leapArc||0):e.type==='swordsaint'?(e.slamArc||0):0;
  if(airborne){
    ctx.translate(0,e.type==='stormray'?-leapArc*98:e.type==='flea'?-leapArc*78:e.type==='swordsaint'?-leapArc*75:-6);
  }
  // 띄워 올리기: the shadow stays on the ground while the body rises and falls.
  const lift=e.liftArc||0;
  if(lift>0){
    ctx.save();ctx.fillStyle=`rgba(0,0,0,${.3*(1-lift*.4)})`;
    ctx.beginPath();ctx.ellipse(0,e.r*.5,e.r*(1-lift*.3),e.r*.36*(1-lift*.3),0,0,TAU);ctx.fill();ctx.restore();
    ctx.translate(0,-lift*70);ctx.scale(1+lift*.15,1+lift*.15);
  }
  if(e.sword){
    const blade=orbitalBladePose(e.type,e,e.sword);
    const swordGhost=variantWeaponPainter('swordsaint',e.variant)||paintSaintSword;
    const swordCurrent=variantWeaponPainter('swordsaint',e.variant,variantSeed(e),time,reduced)||swordGhost;
    const saintRibbon=e.type==='swordsaint'&&!reduced;
    const age=debuffNow-e.saintAttackAt;
    if(saintRibbon)drawSwordSaintRibbon(ctx,`enemy:${e.id}`,e,{sw_angle:e.angle,sw_w:blade.width,sw_h:blade.length},blade.radius,time);
    else swordSaintRibbons.delete(`enemy:${e.id}`);
    drawSaintSwordEffect(ctx,e,blade,age,reduced,true,'under');
    trailed(ctx,e.id,e.angle,blade.radius,blade.width,blade.length,time,reduced||saintRibbon,{length:80,alpha:.22,maxSteps:1},swordGhost,swordCurrent);
    drawSaintSwordEffect(ctx,e,blade,age,reduced,true,'over');
    if(showBladeHitboxes&&!e.sword.harmless)drawOrbitBladeBounds(ctx,blade,0,0);
    if(e.sword.dual){
      const back=orbitalBladePose(e.type,e,e.sword,Math.PI);
      if(saintRibbon)drawSwordSaintRibbon(ctx,`enemy:${e.id}:2`,e,{sw_angle:e.angle+Math.PI,sw_w:back.width,sw_h:back.length},back.radius,time);
      else swordSaintRibbons.delete(`enemy:${e.id}:2`);
      trailed(ctx,`${e.id}:2`,e.angle+Math.PI,back.radius,back.width,back.length,time,reduced||saintRibbon,{length:80,alpha:.22,maxSteps:1},swordGhost,swordCurrent);
      drawSaintSwordEffect(ctx,e,back,age,reduced,false);
      if(showBladeHitboxes&&!e.sword.harmless)drawOrbitBladeBounds(ctx,back,0,0);
    }else swordSaintRibbons.delete(`enemy:${e.id}:2`);
  }else if(e.type==='swordsaint'){
    swordSaintRibbons.delete(`enemy:${e.id}`);
    swordSaintRibbons.delete(`enemy:${e.id}:2`);
  }
  if(e.type==='gatekeeper'&&e.guarding){
    const g=ctx.createRadialGradient(0,0,e.r*.45,0,0,e.r+12);
    g.addColorStop(0,'rgba(120,195,255,.04)');g.addColorStop(.75,'rgba(130,200,255,.28)');g.addColorStop(1,'rgba(130,200,255,0)');
    circle(ctx,0,0,e.r+12,g);
  }
  // The spear only emerges during the attack windup (pulled back to throw), staying hidden before attacking.
  const spearDraw=e.type!=='lancer'||e.phase!=='windup'?0:reduced?1:Math.min(1,enemyPhaseAge(e,debuffNow)/140);
  if(spearDraw>0){
    const pixel=(e.spearReach??LANCER_HELD_REACH)/(62-4);
    ctx.save();ctx.rotate((e.facing||0)+Math.PI/2);
    if(e.phase==='windup'&&!reduced)ctx.translate(0,10*Math.min(1,enemyPhaseAge(e,debuffNow)/450));
    if(spearDraw<1){
      // Hide the part of the spear still inside the body as it slides forward.
      ctx.beginPath();ctx.rect(-8*pixel,-62*pixel,15*pixel,66*pixel);ctx.clip();
      const ease=spearDraw*spearDraw*(3-2*spearDraw);
      ctx.translate(0,66*pixel*(1-ease));
    }
    withWeaponVariant(ctx,e.variant,()=>sprite(ctx,'enemy-weapon:lancer',-8*pixel,-62*pixel,15*pixel,66*pixel));
    drawWeaponVariantFx(ctx,e.variant,-.5*pixel,-62*pixel,4*pixel,4*pixel,time,reduced,variantSeed(e));
    ctx.restore();
  }
  if(e.type==='lantern'&&e.phase==='closed'){
    const sr=e.r+10;
    const bg=ctx.createRadialGradient(0,0,sr*.2,0,0,sr);
    bg.addColorStop(0,'rgba(24,62,92,.28)');
    bg.addColorStop(.78,'rgba(56,128,172,.34)');
    bg.addColorStop(1,'rgba(125,212,248,.48)');
    circle(ctx,0,0,sr,bg);
  }
  if(e.type==='forge'||e.type==='valveKnight'){
    // Heat reads on the body: three chest vents light up with heat; at three
    // they go white. Cooling turns the body dark blue and bares the red core.
    const h=Math.min(3,e.heat||0),cooled=e.phase==='cooled',venting=e.phase==='vent';
    if(h>0&&!cooled){
      const g=ctx.createRadialGradient(0,0,e.r*.4,0,0,e.r+12);
      g.addColorStop(0,'rgba(255,130,40,0)');g.addColorStop(.7,`rgba(255,110,30,${.12*h})`);g.addColorStop(1,'rgba(255,80,20,0)');
      circle(ctx,0,0,e.r+12,g);
    }
    if(cooled){
      circle(ctx,0,0,e.r*.95,'rgba(40,70,110,.38)');
      const beat=reduced?1:.75+.25*Math.sin(time/110);
      circle(ctx,0,e.r*.12,e.r*.26*beat,'#ff4a3a','#ffd0a0',2);
      if(e.type==='forge'){
        for(const side of [-1,1]){
          paintProcessedEffect(ctx,'forgeCooling',side*e.r*.31,-e.r*.62,e.r*1.16,time+side*100,{reduced,alpha:.88});
        }
      }
    }
    for(let i=0;i<3;i++){
      const lit=!cooled&&i<h,hot=h>=3||venting;
      ctx.fillStyle=lit?(hot?'#fff4d8':'#ff9e3a'):'rgba(30,20,16,.75)';
      ctx.fillRect((i-1)*e.r*.3-3,-e.r*.42,6,e.r*.34);
    }
    for(let i=0;i<3;i++)circle(ctx,(i-1)*12,-e.r-12,4,!cooled&&i<h?'#ff9e3a':'rgba(30,20,16,.65)',!cooled&&i<h?'#ffe6a0':'#665040',1.4);
  }
  if(e.type==='rootcrown'){
    if(e.armor>1&&bodyPose?.key!=='enemy-sheet:rootcrownExposed'){
      const beat=reduced?1:.75+.25*Math.sin(time/110);
      circle(ctx,0,0,e.r*.28*beat,'#c84b6bcc','#ffd88a',1.8);
    }
  }
  if((e.type==='shellback'||e.type==='valveKnight')&&e.guarding){
    const f=e.facing||0,flash=!!e.blockFlash,half=e.type==='valveKnight'?70*Math.PI/180:1.05;
    ctx.save();
    ctx.fillStyle=flash?'rgba(220,245,255,.35)':'rgba(216,207,160,.16)';
    ctx.beginPath();ctx.moveTo(0,0);ctx.arc(0,0,e.r+8,f-half,f+half);ctx.closePath();ctx.fill();
    ctx.strokeStyle=flash?'#f0fbff':'#e6dca8';ctx.lineWidth=flash?5.5:3.5;
    ctx.beginPath();ctx.arc(0,0,e.r+8,f-half,f+half);ctx.stroke();
    ctx.restore();
  }
  if(e.hasted&&!reduced){
    const pulse=.5+.5*Math.sin(time/120);
    circle(ctx,0,0,e.r+6,`rgba(244,184,106,${.08+.06*pulse})`,`rgba(255,204,120,${.55+.35*pulse})`,2);
    ctx.strokeStyle='#ffd488';ctx.lineWidth=2;
    for(const sd of [-1,1]){
      const off=(time/90)%6;
      ctx.beginPath();ctx.moveTo(sd*(e.r+5+off),-6);ctx.lineTo(sd*(e.r+11+off),0);ctx.lineTo(sd*(e.r+5+off),6);ctx.stroke();
    }
  }
  ctx.save();
  if(recoil?.saberImpact&&!reduced){
    const kick=Math.min(11,5+e.r*.15)*Math.max(0,1-(time-recoil.born)/110);
    ctx.translate(recoil.nx*kick,recoil.ny*kick);
  }
  if(!reduced&&e.hopProgress!=null&&e.hopProgress<1){
    const t=e.hopProgress,lift=Math.sin(t*Math.PI);
    const squash=Math.cos(t*Math.PI*3)*(1-t)*.16;
    ctx.translate(0,-lift*(e.type==='mite'?7:11));
    ctx.scale(1+squash,1-squash);
  }
  applyBodyMotion(ctx,e,time,debuffNow,reduced);
  const moving=Math.hypot(e.vx||0,e.vy||0)>1;
  if(e.type==='lantern'&&e.phase==='closed')ctx.globalAlpha=.75;
  if(e.type==='flea'){
    const zScale=1+leapArc*.55;
    const faceLeft=e.leapDir?e.leapDir<0:(e.phase==='windup'&&Number.isFinite(e.aimX))?e.aimX<0:(e.vx||0)<-1;
    if(leapArc>0)ctx.rotate((faceLeft?-1:1)*leapArc*.22);
    ctx.scale(faceLeft?-zScale:zScale,zScale);
  }else if(e.type==='cannon'&&bodyPose){
    const facing=e.facing||0;
    const aim=e.bodyWindupUntil>debuffNow||bodyPose.frame>0?e.aimAngle??facing:facing;
    ctx.rotate(aim+Math.PI/5);
  }else if(UPRIGHT_ENEMIES.has(e.type)){
    if(e.type==='balloonPart'){
      if(!reduced)ctx.rotate(Math.sin(time/260+(e.side||1))*.12);
    }else if(!reduced){
      // Walking upright bodies bob a little instead of rocking side to side. The bob
      // grows with speed, so physics jitter near standstill never makes the head nod.
      // One-frame bodies have no walk cycle, so they step harder and rock a little.
      const still=!(bodyPose?.frames>1)||(e.type==='charger'&&e.phase==='hunt');
      const spd=walkSpeed?walkSpeed(e):Math.hypot(e.vx||0,e.vy||0);
      const walk=Math.min(1,Math.max(0,(spd-(still?4:12))/(still?30:48)));
      if(walk>0){
        const step=time/(still?170:150)+(e.seed||0);
        ctx.translate(0,-Math.abs(Math.sin(step))*(still?2.6:1.6)*walk);
        if(still)ctx.rotate(Math.sin(step)*.045*walk);
      }
    }
    if(e.type==='shroom'&&e.tpProgress!=null&&e.tpProgress<.6){const s=Math.max(.01,(e.tpProgress-SHROOM_HIDE)/(.6-SHROOM_HIDE));ctx.scale(s,s);}
  }else if(e.type==='resobell'){
    // The resonance bell swings on its sheet frames instead of spinning.
  }else if(e.type==='egg'){
    // The egg trembles harder as it nears hatching.
    if(!reduced)ctx.rotate(Math.sin(time/90+(e.seed||0))*(.03+.13*Math.max(0,1-(e.hatchLeft??0)/1500)));
  }else{
    // Turning enemies show their real facing; attackers face their locked aim.
    const facing=e.variant==='shield'||e.secondVariant==='shield'?e.shieldAngle??e.facing:e.facing;
    const aiming=(e.type==='charger'&&e.phase!=='hunt')||e.type==='spitter';
    const direction=Number.isFinite(facing)&&(e.variant==='shield'||FACED.has(e.type)||e.phase!=='hunt'||!moving) ? facing : aiming ? Math.atan2(e.aimY,e.aimX) : moving ? Math.atan2(e.vy,e.vx) : -Math.PI/2;
    ctx.rotate(direction+Math.PI/2);
  }
  const burning=debuffs?.burn>debuffNow||(!debuffs&&e.burnUntil>debuffNow);
  if(!reduced && recentFlashIds.has(e.id))ctx.filter=recentBleedIds.has(e.id)?'sepia(1) saturate(6) hue-rotate(-55deg) brightness(1.6)':'brightness(2.8) saturate(.3)';
  else if(e.type==='bomber'&&e.phase==='fuse'&&Math.floor(time/90)%2)ctx.filter=`${element?VARIANT_FILTER[e.variant]+' ':''}brightness(2.2)`;
  else if(chargeTint>0)ctx.filter=chargedSpitterFilter(e.variant,chargeTint);
  else if(e.type==='lantern'&&e.phase==='open')ctx.filter=`${element?VARIANT_FILTER[e.variant]+' ':''}brightness(1.25)`;
  else if(e.type==='pillar')ctx.filter=VARIANT_FILTER[e.slideVfx]||'saturate(1.45) brightness(1.12) hue-rotate(-6deg)';
  else if(debuffs?.frozen>debuffNow)ctx.filter='sepia(.65) saturate(2) hue-rotate(150deg) brightness(1.15)';
  else if(burning)ctx.filter='sepia(1) saturate(3) hue-rotate(-43deg) brightness(1.1)';
  else if(debuffs?.exhaust>debuffNow||(!debuffs&&e.exhausted))ctx.filter='grayscale(.7) brightness(.8)';
  else if(VARIANT_FILTER[e.variant])ctx.filter=VARIANT_FILTER[e.variant];
  if(e.hiddenLeft>0)ctx.globalAlpha*=.2;
  const decoyMissFade=Math.min(1,(e.maskMissLeft||0)/220);
  ctx.globalAlpha*=1-.78*decoyMissFade;
  const drawn=enemySpriteExtent(art,e.r);
  const snowman=e.snowmanLeft>0&&paintProcessedEffect(ctx,'snowmanRoll',0,0,drawn*2,time,{reduced});
  if(!snowman&&e.type==='drum'){
    const beat=reduced?1:1+.08*Math.sin(time/110+(e.seed||0));
    const [outer,outerEdge,inner,innerEdge]=DRUM_COLORS;
    circle(ctx,0,0,e.r*beat,outer,outerEdge,2.5);
    circle(ctx,0,0,e.r*.62*beat,inner,innerEdge,1.5);
  }else if(!snowman){
    const dancing=e.type==='bladedancer'&&e.bladeDanceLeft>0
      &&paintProcessedEffect(ctx,'bladedancerDance',0,0,drawn*2,e.bladeDanceAge||0,{left:e.bladeDanceLeft,reduced});
    if(!dancing){
      const {key,frame,frames}=bodyPose||{key:sprites[art]?art:'enemy'};
      const flip=bodyPose?Boolean(bodyPose.flip):shouldFlipUpright(e);
      // The judge's torso sits above the cell centre, and left of it in the one-frame art and the side walk; shift it onto the hitbox centre.
      const judge=art==='clockJudge',judgeSheet=judge&&frames>1;
      // The 6-frame clockhand walk/slash sheets fill the 48x64 cell with the torso (55/52px tall, centred)
      // whereas the 1-frame art puts a 36px torso above the hanging hand; scale and centre them to match.
      const clockhandSheet=art==='clockhand'&&frames>1;
      const bodyDrawn=clockhandSheet?drawn*(key==='enemy-sheet:clockhandTickSlash'?36/52:36/55):drawn*(key==='enemy-sheet:stakePulse'?36/30:(PENDULUM_SHEET_SCALE[key]||1));
      // Keeps the wheel hub on the aim line in every launch frame.
      const hubShift=key==='enemy-sheet:rollerWheelLaunch'?ROLLER_HUB_SHIFT[frame]*drawn*2/56:0;
      if(flip){ctx.save();ctx.scale(-1,1);}
      const bodyX=-bodyDrawn+hubShift-(key==='duelist'?drawn*.22:0)+(judge&&!judgeSheet?drawn*.0875:key==='enemy-sheet:clockJudgeWalkSide'?drawn*.05:0),bodyY=-bodyDrawn+(judge?drawn*(judgeSheet?.131:.156):0)-(art==='pendulum'&&!PENDULUM_SHEET_SCALE[key]?PENDULUM_BODY_LIFT*drawn:0);
      if(art==='pendulum')drawPendulumHeldAxe(ctx,e,key,frame,bodyDrawn,time,reduced,debuffNow);
      if(burning)neonBody(ctx,key,'burn',bodyX,bodyY,bodyDrawn*2,bodyDrawn*2,time,reduced,frame,frames);
      if(e.variant==='swift')drawSwiftGhosts(ctx,e,key,bodyX,bodyY,bodyDrawn*2,bodyDrawn*2,frame,frames,reduced,variantFrame);
      if(e.variant==='split')drawSplitHalves(ctx,e,key,bodyX,bodyY,bodyDrawn*2,bodyDrawn*2,frame,frames,time,reduced);
      sprite(ctx,key,bodyX,bodyY,bodyDrawn*2,bodyDrawn*2,frame,frames);
      if(e.maskSwap>0){
        ctx.save();
        ctx.filter='none';
        ctx.globalAlpha*=e.maskSwap*.65;
        const shift=reduced?0:drawn*.24*e.maskSwap;
        spriteSilhouette(ctx,key,bodyX+shift,bodyY,bodyDrawn*2,bodyDrawn*2,'#c394eb',frame,frames);
        ctx.restore();
      }
      if(e.variant==='split')drawSplitSeam(ctx,e,key,bodyX,bodyY,bodyDrawn*2,bodyDrawn*2,frame,frames,time,reduced);
      if(e.type==='flea'&&e.phase==='leap'){
        ctx.save();ctx.globalAlpha*=.48;
        spriteSilhouette(ctx,key,bodyX,bodyY,bodyDrawn*2,bodyDrawn*2,'#9ee6ff',frame,frames);
        ctx.restore();
      }
      if(flip)ctx.restore();
    }
    if((e.type==='leech'||e.type==='chick')&&(e.lunging||e.phase==='lunge')){
      ctx.save();ctx.globalAlpha*=.48;
      spriteSilhouette(ctx,bodyPose?.key||(sprites[art]?art:'leech'),-drawn,-drawn,drawn*2,drawn*2,'#9ee6ff',bodyPose?.frame,bodyPose?.frames);
      ctx.restore();
    }
    if(e.type==='sickler'&&!e.unarmed){
      const sicklerFlip=bodyPose?Boolean(bodyPose.flip):shouldFlipUpright(e);
      if(sicklerFlip){ctx.save();ctx.scale(-1,1);}
      const hand=SICKLER_HANDS[bodyPose?.frame||0]||SICKLER_HANDS[0],size=drawn*1.05;
      const sx=-drawn*(6/7)+drawn*(12/7)*hand[0]-size*.72,sy=-drawn+drawn*2*hand[1]-size*.86;
      withWeaponVariant(ctx,e.variant,()=>sprite(ctx,'enemy-weapon:sickler',sx,sy,size,size),!reduced);
      drawWeaponVariantFx(ctx,e.variant,sx+size/2,sy+size*.1,sy+size*.9,size*.3,time,reduced,variantSeed(e));
      if(sicklerFlip)ctx.restore();
    }
  }
  if(e.variant==='rift'){
    ctx.filter='none';ctx.globalAlpha=1;
    drawVariantFront(ctx,e,drawn,time,reduced);
  }
  ctx.restore();ctx.globalAlpha=1;
  if(e.type==='lantern'&&e.phase==='closed'){
    const sr=e.r+10,pulse=reduced?1:.96+.04*Math.sin(time/220+(e.seed||0));
    ctx.save();
    // Solid dome tint over the closed jellyfish so it reads as encased in armor.
    const dome=ctx.createRadialGradient(-sr*.28,-sr*.3,sr*.1,0,0,sr);
    dome.addColorStop(0,'rgba(220,246,255,.16)');
    dome.addColorStop(.62,'rgba(90,175,220,.14)');
    dome.addColorStop(1,'rgba(148,226,255,.38)');
    circle(ctx,0,0,sr,dome);
    // Heavy beveled outer shell ring.
    circle(ctx,0,0,sr,null,'#193c56',7.5);
    circle(ctx,0,0,sr,null,'#78d2f5',4);
    circle(ctx,0,0,sr-2,null,`rgba(226,248,255,${.72*pulse})`,1.4);
    // Four interlocking armor clasps around the rim.
    ctx.lineCap='butt';
    for(let i=0;i<4;i++){
      const mid=i*Math.PI/2+Math.PI/4,span=.38;
      ctx.beginPath();ctx.arc(0,0,sr+1,mid-span,mid+span);
      ctx.strokeStyle='#15324a';ctx.lineWidth=8.5;ctx.stroke();
      ctx.beginPath();ctx.arc(0,0,sr+1,mid-span+.05,mid+span-.05);
      ctx.strokeStyle='#b8ecff';ctx.lineWidth=4;ctx.stroke();
    }
    // Crisp specular reflection on upper-left dome surface.
    ctx.beginPath();ctx.arc(0,0,sr-6,-2.45,-1.55);
    ctx.strokeStyle='rgba(235,252,255,.68)';ctx.lineWidth=3;ctx.lineCap='round';ctx.stroke();
    ctx.restore();
  }
  if(e.variant&&e.variant!=='rift')drawVariantFront(ctx,e,drawn,time,reduced);
  if(secondVariant)drawVariantFront(ctx,secondVariant,drawn,time,reduced);
  drawDecoyMiss(ctx,e.r,decoyMissFade,reduced);
  drawMaskSwapImpact(ctx,e,reduced);
  drawSplitProtection(ctx,e,reduced);
  if(e.superconductContactLeft>0){
    const duration=effectArt.elementalReaction.duration;
    paintProcessedEffect(ctx,'elementalReaction',0,0,e.r*2.5,duration-e.superconductContactLeft,{group:2,reduced});
  }
  if(e.ledgerUntil>debuffNow)drawThunderLedgerMark(ctx,0,0,e.r,time,reduced,!(e.ledgerCd>debuffNow));
  drawPixelDebuffs(ctx,debuffs,debuffNow,time,reduced,{
    top:hasMark?Math.min(-drawn-10,-e.r-34):-drawn-10,feet:Math.min(e.r+6,drawn*.75+5),side:Math.max(16,Math.min(drawn*.82+8,58)),
    vulnerable,enemyId:e.id,burnRadius:drawn*.82,
  });
  if(e.type!=='segment'&&e.type!=='balloonPart'&&e.type!=='drum'&&!e.maestroPhantom&&!e.fakeBell&&e.tier!=='boss'){
    const isElite=e.tier==='elite';
    const w=isElite?72:48;
    const hpOwner=e.maskRole==='decoy'?drawState.renderEnemies.find(o=>o.id===e.maskLinkId)||e:e;
    // The clockhand's hanging hand is not part of its body, so its bar sits under the body like a plain enemy's.
    // bladedancer's feet end at row 53/64 (21/32 of drawn below centre), leaving empty padding below; place the bar right under the feet.
    const barY=art==='bladedancer'?drawn*22/32+8:(SPRITE_SIZE[art]&&art!=='clockhand')||e.type==='banner'?Math.max(e.r+12,drawn+4):e.r+12;
    const bx=isVariant?11-w/2:-w/2;
    if(!drawState.hideHealthBars){ctx.fillStyle = '#071018'; ctx.fillRect(bx,barY,w,5);}
    drawHealthFill(ctx,e.id,bx,barY,w,5,hpOwner.hp,hpOwner.hpmax,e.tamed?PLAYER_HEALTH_COLOR:isVariant?variantHealthColor(e):HEALTH_COLOR,time,reduced,debuffs?.dotDamage);
    if(isElite)drawHealthTicks(ctx,bx,barY,w,5,4,2);
    if(e.plate>0&&e.platemax)drawPlateBar(ctx,bx,barY-4,w,3,e.plate,e.platemax);
    if(isElite)drawEliteHealthFrame(ctx,bx,barY,w,5);
    if(vulnerable||debuffs?.vulnerable>debuffNow)drawVulnerableBar(ctx,bx,barY,w,5,time,reduced);
    if(isVariant)drawVariantHealthMark(ctx,bx-2,barY+2.5,e);
    if(e.goldLeft>0&&!e.tamed)drawCountdownBar(ctx,bx,barY+7,w,e.goldLeft/GOLDEN_LIFE_MS);
    if(e.type==='egg'&&e.hatchLeft!=null){
      const ratio=Math.max(0,Math.min(1,1-e.hatchLeft/(e.hatchTotal||2200)));
      ctx.fillStyle='#071018';ctx.fillRect(-w/2,barY+7,w,4);
      ctx.fillStyle='#ffe8b8';ctx.fillRect(-w/2,barY+7,w*ratio,4);
    }
  }
  if(e.type==='crab'&&e.sutureLeft>0){
    const w=68,by=-drawn-14,ratio=Math.max(0,Math.min(1,1-e.sutureLeft/1800));
    ctx.fillStyle='#071018';ctx.fillRect(-w/2,by,w,5);
    ctx.fillStyle='#ffe58f';ctx.fillRect(-w/2,by,w*ratio,5);
    if(e.sutureBreak>0){
      ctx.fillStyle='#ff6b6b';ctx.fillRect(-w/2,by+6,w*Math.min(1,e.sutureBreak),3);
    }
  }
  ctx.restore();
  drawEnemyMotionFx(ctx,e.id,x-e.x,y-e.y,debuffNow,'air');
}

function drawEnemyTethers(ctx, enemies, me, size, time, reduced) {
  if (!enemies?.length) return;
  const byId = new Map(enemies.map(e => [e.id, e]));
  const hasRootArt = Boolean(sprites.knotstumpRootTether?.complete && sprites.knotstumpRootTether.naturalWidth);
  for (const e of enemies) {
    if ((e.type !== 'knot' && e.type !== 'rootlet') || !e.parentId) continue;
    const p = byId.get(e.parentId);
    if (!p) continue;
    const x = size.width / 2 + e.x - me.pos.x, y = size.height / 2 + e.y - me.pos.y;
    const px = size.width / 2 + p.x - me.pos.x, py = size.height / 2 + p.y - me.pos.y;
    const mx = (x + px) / 2 - (py - y) * 0.12, my = (y + py) / 2 + (px - x) * 0.12;
    ctx.save();
    if (hasRootArt) {
      // 864 root tether (64x24, opaque 58x14, horizontal sap pulse left->right) tiled along the gentle curve.
      const dist = Math.hypot(x - px, y - py);
      const steps = Math.max(2, Math.ceil(dist / 48));
      const sample = (t) => {
        const u = 1 - t;
        return [u * u * px + 2 * u * t * mx + t * t * x, u * u * py + 2 * u * t * my + t * t * y];
      };
      for (let i = 0; i < steps; i++) {
        const [x0, y0] = sample(i / steps);
        const [x1, y1] = sample((i + 1) / steps);
        const segLen = Math.hypot(x1 - x0, y1 - y0);
        if (segLen < 1) continue;
        const ang = Math.atan2(y1 - y0, x1 - x0);
        const age = Math.max(0, time - i * 160);
        paintProcessedEffect(ctx, 'knotstumpRootTether', (x0 + x1) / 2, (y0 + y1) / 2, segLen * 64 / 52, age, {
          reduced,
          angle: ang,
          height: 22,
        });
      }
    } else {
      ctx.lineCap = 'round';
      // Dark bark outer silhouette (underneath knotstump body)
      ctx.strokeStyle = '#24301fcc';
      ctx.lineWidth = 8;
      ctx.beginPath(); ctx.moveTo(px, py); ctx.quadraticCurveTo(mx, my, x, y); ctx.stroke();
      // Woody vine body
      ctx.strokeStyle = '#4c663acc';
      ctx.lineWidth = 5;
      ctx.beginPath(); ctx.moveTo(px, py); ctx.quadraticCurveTo(mx, my, x, y); ctx.stroke();
      // Mossy highlight vein
      ctx.strokeStyle = '#8ec24cbb';
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(px, py); ctx.quadraticCurveTo(mx, my, x, y); ctx.stroke();
    }
    if (e.type === 'knot' && !reduced && p.hp < p.hpmax) {
      ctx.fillStyle = '#d8f2a0';
      for (let i = 0; i < 3; i++) {
        const t = 1 - ((time / 900 + i / 3) % 1), u = 1 - t;
        ctx.beginPath();
        ctx.arc(u * u * x + 2 * u * t * mx + t * t * px, u * u * y + 2 * u * t * my + t * t * py, 3, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
  }
}

export {
  drawSkillZones, drawEnemy, drawEnemyTethers,
};
