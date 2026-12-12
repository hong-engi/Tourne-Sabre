import {playerHurtbox,enemyHurtbox} from './arenaGeometry';
import {map,shotAt,isSwordsaintWave} from './map';
import {Player} from './object';
import { swordSkinEffects } from './swordSkinArt';
import {createEnemySprite} from './enemyArt';
import {ENEMY_NAMES} from './enemyNames';
import {
  sprites, enemySprites, sprite, drawState, activeSwordEffects,
  enemyHealth, seenShieldBreaks, trails, syncFrameLookups, circle,
  HEALTH_COLOR, variantHealthColor, hasEnemyVariant,
  drawHealthFill, combinedDotDamage, drawVulnerableBar, drawHealthTicks, drawVariantHealthMark,
  paintProcessedEffect,
  resetEffects, resumeEffects, addEffect,
  drawNativeEffectSampleSprite, loadEffectSampleSprites, arenaZoom,
} from './drawSprites';
import {
  shotTint, SPINNER_BLADE, enemySpriteExtent, drawOrder, drawProjectile, enemyArtKey,
} from './drawVariants';
import { drawHazards } from './drawHazards';
import {
  drawChronoField, drawGravityField, drawPlayerBladeBounds,
  actor, drawHoundBlades, drawDetachedBlades, drawPlayerDeath,
  DEATH_ANIM_MS, drawReviveIris, drawLootWeaponItem,
} from './drawActors';
import { drawSkillZones, drawEnemy, drawEnemyTethers } from './drawEnemies';
import { drawFateFloorWorld, drawRouletteOverlays } from './rouletteOverlay';
import {
  KILL_ORB_HEIGHT, ORB_ART, ORB_HEIGHT,
  drawAugmentGem, crystal, floor,
  bossEncounterId, drawBossIntro, finePointer, drawGoldenPointers, bossBar, drawPickupPointers, drawLowHealthEdge,
  drawHitContacts, feedback, drawSolidGroundSlams, drawPixelLevelUpAura, showShieldBreak,
  drawChest, drawPracticeTarget, drawFieldEvent,
} from './drawEffects';
import { drawFieldTerrain } from './terrainArt';
import { themeOf } from './enemyThemes';
const {hazardForces}=require('./hazardGeometry');
const {getMetaState}=require('./metaStore');
const {separateBodies,hasIntangibleBody}=require('./bodyPhysics');
const {drawBossArena}=require('./arenaArt');
// 재화 드롭은 경험치 결정(높이 38~56)과 비슷하게 보이도록 원본 픽셀의 정수배로 그린다.
const CURRENCY_DROP_SIZE = 40, SHARD_DROP_SIZE = 64, SHARD_JACKPOT_DROP_SIZE = 80;

export {
  resetEffects, resumeEffects, addEffect,
  drawNativeEffectSampleSprite, loadEffectSampleSprites,
  DEATH_ANIM_MS, drawReviveIris, arenaZoom,
};

function drawWorld(ctx, me, size, time, reduced, deathElapsed, holdDeathPose, pointerScale) {
  const {width, height} = size;
  if (!width || !height) return;
  const camera = me ? me.pos : {x: 0, y: 0, idle: true};
  floor(ctx, width, height, camera, time, reduced, me&&map.threat?.roster?.theme, me&&me.mode!=='pvp'?me.difficulty:undefined);
  if (me) {
    if(me.tutorialMarker&&deathElapsed===undefined){
      const marker=me.tutorialMarker,dx=marker.x-camera.x,dy=marker.y-camera.y;
      const edge=marker.r+24;
      const scale=Math.min(1,Math.max(1,width/2-edge)/Math.abs(dx),Math.max(1,height/2-edge)/Math.abs(dy));
      const x=width/2+dx*scale,y=height/2+dy*scale;
      ctx.save();
      if(scale<1){
        ctx.translate(x,y);
        ctx.rotate(Math.atan2(dy,dx));
        ctx.fillStyle='#c4eca6';
        ctx.beginPath();
        ctx.moveTo(12,0);ctx.lineTo(-8,-8);ctx.lineTo(-8,8);ctx.fill();
      }else{
        const touching=Math.hypot(dx,dy)<=marker.r+me.r;
        const color=touching?'#e3ffb8':'#c4eca6';
        if(touching){
          ctx.shadowColor='#a7f976';
          ctx.shadowBlur=16;
        }else{
          ctx.setLineDash([4,4]);
        }
        circle(ctx,x,y,marker.r,touching?'rgba(167, 249, 118, .32)':'rgba(196, 236, 166, .15)',color,touching?3:2);
        circle(ctx,x,y,4,color);
      }
      ctx.restore();
    }
    if(me.tutorialTarget?.hp>0&&deathElapsed===undefined){
      const {x,y,r,hitAt,hp}=me.tutorialTarget;
      drawPracticeTarget(ctx,width/2+x-camera.x,height/2+y-camera.y,r,time-(hitAt??-Infinity)<180,hp);
    }
    const sNow=map.serverNow?map.serverNow():Date.now();
    drawBossArena(ctx,camera,size,time,reduced,map.bossRing,sNow,map.stageTheme);
    const quietFx=!!holdDeathPose;
    const slamPalette=activeSwordEffects().slam;
    if(!quietFx)drawSolidGroundSlams(ctx,camera,size,time,reduced,slamPalette);
    if (deathElapsed===undefined) drawFieldEvent(ctx,map.fieldEvent,camera,width,height,map.fieldEventEnd);
    const enemyStatusTime=map.enemyMotion.stampAt(time)??sNow;
    const playerStatusTime=map.playerMotion.stampAt(time)??sNow;
    for(const [id,stamp] of seenShieldBreaks)if(sNow-stamp>=1000)seenShieldBreaks.delete(id);
    showShieldBreak(me.id,me.shieldBreakAt,me.pos,me.r,sNow,time);
    if (drawState.lastPlayer && drawState.lastPlayer.id === me.id && me.hp < drawState.lastPlayer.hp) {
      const noImpact = me.impactHurtSeq != null && (me.impactHurtSeq || 0) === (drawState.lastPlayer.impactHurtSeq || 0);
      addEffect('hurt',{...me.pos,id:me.id,noImpact},`−${Math.ceil(drawState.lastPlayer.hp-me.hp)}`,time);
    }
    if(drawState.lastPlayer && !drawState.lastPlayer.reviveUsed && me.reviveUsed)addEffect('level',me.pos,'불사');
    drawState.lastPlayer = {id: me.id, hp: me.hp,reviveUsed:me.reviveUsed,impactHurtSeq:me.impactHurtSeq};
    drawState.absorbAnchor = me.pos;
    drawState.playerAnchor = {id: me.id, pos: me.pos};
    map.itemList.forEach(item => {
      const x = width / 2 + item.x - me.pos.x, y = height / 2 + item.y - me.pos.y;
      if (x > -30 && x < width + 30 && y > -30 && y < height + 30) crystal(ctx, x, y, item.xp, time, reduced, item._id);
    });
    (map.orbs || []).forEach(orb => {
      const x = width / 2 + orb.x - me.pos.x, y = height / 2 + orb.y - me.pos.y;
      const pad = (orb.r || 10) + 40;
      if (x < -pad || x > width + pad || y < -pad || y > height + pad) return;
      if (orb.kind === 'capture') {
        const r = orb.r || 58;
        const pct = Math.max(0, Math.min(1, orb.progress || 0));
        ctx.save();
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.fillStyle = orb.holder ? 'rgba(141, 216, 207, 0.16)' : 'rgba(240, 195, 106, 0.1)';
        ctx.fill();
        ctx.lineWidth = 2;
        ctx.strokeStyle = orb.holder ? 'rgba(141, 216, 207, 0.8)' : 'rgba(240, 195, 106, 0.55)';
        ctx.setLineDash([6, 4]);
        ctx.stroke();
        ctx.setLineDash([]);
        if (pct > 0) {
          ctx.beginPath();
          ctx.arc(x, y, r + 5, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * pct);
          ctx.lineWidth = 4;
          ctx.strokeStyle = '#8dd8cf';
          ctx.stroke();
        }
        crystal(ctx, x, y, orb.xp, time, reduced, orb.id);
        if (!me.lobby) {
          ctx.font = '700 12px "Pretendard Variable", sans-serif';
          ctx.textAlign = 'center';
          ctx.fillStyle = '#f8e6b4';
          ctx.fillText(`+${orb.xp} XP`, x, y + r + 16);
        }
        ctx.restore();
      } else if (orb.kind === 'weapon') {
        drawLootWeaponItem(ctx, orb.weapon || 'spear', x, y, time, reduced);
      } else if (orb.kind === 'heal') {
        const r = (orb.r || 9) + (reduced ? 0 : Math.sin(time / 180) * 1.2);
        ctx.save();
        ctx.beginPath();ctx.arc(x, y, r + 5, 0, Math.PI * 2);ctx.fillStyle = 'rgba(120, 230, 150, 0.2)';ctx.fill();
        ctx.beginPath();ctx.arc(x, y, r, 0, Math.PI * 2);ctx.fillStyle = '#86e5a0';ctx.fill();
        ctx.lineWidth = 2;ctx.strokeStyle = '#e8fff0';ctx.stroke();
        ctx.fillStyle = '#e8fff0';ctx.fillRect(x - 1.5, y - r * .55, 3, r * 1.1);ctx.fillRect(x - r * .55, y - 1.5, r * 1.1, 3);
        ctx.restore();
      } else if (orb.kind === 'seal' || orb.kind === 'essence') {
        const isSeal = orb.kind === 'seal';
        const bob = reduced ? 0 : Math.round(Math.sin(time / 160 + (orb.x || 0)) * 2);
        const sy = Math.round(y) + bob, sx = Math.round(x);
        if (!paintProcessedEffect(ctx, isSeal ? 'bossSealPickup' : 'transcendentEssencePickup', sx, sy, CURRENCY_DROP_SIZE, time, { reduced })) {
          const s = 8;
          ctx.save();
          ctx.fillStyle = isSeal ? '#164e63' : '#4c1d95';
          ctx.fillRect(sx - s, sy - s, s * 2, s * 2);
          ctx.fillStyle = isSeal ? '#0891b2' : '#9333ea';
          ctx.fillRect(sx - s + 2, sy - s + 2, (s - 2) * 2, (s - 2) * 2);
          ctx.fillStyle = isSeal ? '#22d3ee' : '#d6a2ff';
          ctx.fillRect(sx - 3, sy - 3, 6, 6);
          ctx.fillStyle = isSeal ? '#cffafe' : '#faf5ff';
          ctx.fillRect(sx - 1, sy - 1, 2, 2);
          ctx.restore();
        }
      } else if (orb.kind === 'shard') {
        const bob = reduced ? 0 : Math.round(Math.sin(time / 160 + (orb.x || 0)) * 2);
        const sy = Math.round(y) + bob, sx = Math.round(x);
        if (orb.jackpot) {
          ctx.save();
          ctx.fillStyle = 'rgba(34, 197, 94, 0.25)';
          ctx.fillRect(sx - 24, sy - 24, 48, 48);
          ctx.restore();
        }
        if (!paintProcessedEffect(ctx, 'emeraldShardPickup', sx, sy, orb.jackpot ? SHARD_JACKPOT_DROP_SIZE : SHARD_DROP_SIZE, time, { reduced })) {
          const s = orb.jackpot ? 11 : 7;
          ctx.save();
          ctx.fillStyle = '#14532d';
          ctx.fillRect(sx - s - 1, sy - 2, (s + 1) * 2, 4);
          ctx.fillRect(sx - 2, sy - s - 1, 4, (s + 1) * 2);
          ctx.fillStyle = '#16a34a';
          ctx.fillRect(sx - s, sy - 1, s * 2, 2);
          ctx.fillRect(sx - 1, sy - s, 2, s * 2);
          ctx.fillStyle = '#22c55e';
          ctx.fillRect(sx - s + 2, sy - s + 2, (s - 2) * 2, (s - 2) * 2);
          ctx.fillStyle = '#86efac';
          ctx.fillRect(sx - 2, sy - 2, 3, 3);
          ctx.fillStyle = '#ecfdf5';
          ctx.fillRect(sx - 1, sy - 1, 1, 1);
          ctx.restore();
        }
      } else if (orb.kind === 'augment') {
        drawAugmentGem(ctx, x, y, time, reduced, orb.prismatic);
      } else if (orb.kind === 'chest') {
        drawChest(ctx,orb,x,y,time,reduced);
      } else {
        // Elite and large enemies carry explicit reward appearance independent of XP.
        crystal(ctx, x, y, orb.xp, time, reduced, orb.id, ORB_ART[orb.kind]||'xp-chip', ORB_HEIGHT[orb.kind]||KILL_ORB_HEIGHT);
      }
    });
    // The revive spotlight snapshot keeps bodies and projectiles only: no hit
    // flashes, ground zones, particles or floating numbers.
    if(!quietFx)drawHitContacts(ctx,camera,width,height,time,reduced,false,me);
    const liveIds = new Set();
    drawState.renderPlayers.forEach(row => {
      if (row._id === me.id) return;
      liveIds.add(row._id);
      if (enemyHealth.has(row._id) && row.hp < enemyHealth.get(row._id)) addEffect('impact', {id:row._id,x: row.x, y: row.y}, `−${Math.ceil(enemyHealth.get(row._id) - row.hp)}`);
      enemyHealth.set(row._id, row.hp);
      const p = Player.schemaPlayer(row);
      p.poisoned = !!row.poisoned;
      showShieldBreak(p.id,row.shieldBreakAt,p.pos,p.r,sNow,time);
      const x = width / 2 + p.pos.x - me.pos.x, y = height / 2 + p.pos.y - me.pos.y;
      const fieldSlow=!row.skillState?.ghost&&row.slowUntil>playerStatusTime&&row.slowFactor<1;
      if (x > -200 && x < width + 200 && y > -200 && y < height + 200) actor(ctx, p, false, x, y, time, reduced,{debuffs:row.debuffs,debuffNow:playerStatusTime,fieldSlow,skillZones:quietFx?null:map.skillZones});
      else {
        const angle = Math.atan2(p.pos.y - me.pos.y, p.pos.x - me.pos.x);
        const radius = Math.min((width / 2 - 28) / Math.max(.001, Math.abs(Math.cos(angle))), (height / 2 - 100) / Math.max(.001, Math.abs(Math.sin(angle))));
        ctx.save();
        ctx.translate(width / 2 + Math.cos(angle) * radius, height / 2 + Math.sin(angle) * radius);
        ctx.rotate(angle);
        ctx.scale(pointerScale, pointerScale);
        ctx.fillStyle = '#ed9a7d';
        ctx.beginPath(); ctx.moveTo(6, 0); ctx.lineTo(-4, -4); ctx.lineTo(-4, 4); ctx.closePath(); ctx.fill();
        ctx.restore();
      }
    });
    enemyHealth.forEach((_, id) => {if (!liveIds.has(id)) enemyHealth.delete(id);});
    if(!quietFx){
      drawHazards(ctx,me,size,time,reduced);
      if (!me.lobby) drawFateFloorWorld(ctx, me.pos, camera, width, height, time, reduced);
      drawSkillZones(ctx,me,size,time,reduced);
    }
    drawState.lastEnemyList=drawState.renderEnemies;
    drawEnemyTethers(ctx, drawState.renderEnemies, me, size, time, reduced);
    drawOrder(drawState.renderEnemies).forEach(e => drawEnemy(ctx, e, me, size, time, reduced, enemyStatusTime));
    if(!quietFx){
      drawHazards(ctx,me,size,time,reduced,map.hazards,false,true);
      drawSkillZones(ctx,me,size,time,reduced,map.skillZones,me,true);
    }
    for(const shot of map.projectiles?.list||[]){
      // The rotating sword and the waves that split from it share the same render time.
      const renderTime=isSwordsaintWave(shot)?time-map.enemyMotion.delay:time;
      if(shot.firstSeenAt>renderTime||shot.endedAt<=renderTime)continue;
      const at=shotAt(shot,renderTime),x=width/2+at.x-me.pos.x,y=height/2+at.y-me.pos.y;
      drawProjectile(ctx,shot,x,y,renderTime,reduced,true,shotTint(shot,me),{variantTime:quietFx?undefined:renderTime});
    }
    if (deathElapsed === undefined) {
      drawChronoField(ctx,me,width/2,height/2,time,reduced);
      drawGravityField(ctx,me,width/2,height/2,time,reduced);
      drawDetachedBlades(ctx,me,me.pos,size,time,reduced);
    }
    if(!quietFx)drawState.effects.forEach(fx=>{
      if(fx.type!=='levelUp')return;
      const pos=fx.targetId===me.id?me.pos:fx;
      drawPixelLevelUpAura(ctx,width/2+pos.x-camera.x,height/2+pos.y-camera.y,Math.max(0,time-fx.born),reduced,fx.seed);
    });
    if(deathElapsed===undefined&&(me.stealthUntil||0)>sNow&&me.stealthOrigin){
      const ox=width/2+me.stealthOrigin.x-camera.x,oy=height/2+me.stealthOrigin.y-camera.y;
      ctx.save();
      ctx.setLineDash([4,4]);
      ctx.strokeStyle='#7eeeff88';ctx.lineWidth=1.5;
      ctx.beginPath();ctx.moveTo(ox,oy);ctx.lineTo(width/2,height/2);ctx.stroke();
      const pulse=reduced?0:Math.sin(time/180)*3;
      circle(ctx,ox,oy,18+pulse,'#7eeeff14','#7eeeffaa',1.5);
      ctx.setLineDash([]);
      ctx.beginPath();ctx.moveTo(ox-8,oy);ctx.lineTo(ox+8,oy);ctx.moveTo(ox,oy-8);ctx.lineTo(ox,oy+8);ctx.stroke();
      ctx.font='bold 10px monospace, sans-serif';ctx.fillStyle='#9ff3ff';ctx.textAlign='center';
      ctx.fillText('시작 위치',ox,oy-24);
      ctx.restore();
    }
    if (deathElapsed === undefined) {
      actor(ctx, me, true, width / 2, height / 2, time, reduced,{skinId:drawState.activeSkinId,skillZones:quietFx?null:map.skillZones});
      if (me.originBlessings?.includes('originEscort')) {
        const x=Math.round(width/2+36),y=Math.round(height/2-24+(reduced?0:Math.sin(time/240)*4));
        ctx.fillStyle='#bd7bf0';
        ctx.fillRect(x-2,y-8,4,16);
        ctx.fillRect(x-8,y-2,16,4);
        ctx.fillStyle='#fff2b3';
        ctx.fillRect(x-2,y-5,4,10);
        ctx.fillRect(x-5,y-2,10,4);
        ctx.fillStyle='#fffef3';
        ctx.fillRect(x-2,y-2,4,4);
      }
      drawHoundBlades(ctx,me,width/2,height/2,time,reduced);
      drawPlayerSkillOverlays(ctx, me, width / 2, height / 2, camera, width, height, time);
    }
    else drawPlayerDeath(ctx, me, width / 2, height / 2, time, deathElapsed, reduced, holdDeathPose);
    if(!quietFx){
      feedback(ctx, camera, width, height, time, reduced, slamPalette);
      drawHitContacts(ctx,camera,width,height,time,reduced,true);
    }
    if (!me.lobby) drawRouletteOverlays(ctx, width, height, time, reduced);
    trails.forEach((trail,id)=>{if(time-trail.seen>1000)trails.delete(id);});
  }

}

// Draw directly at the device resolution configured by Canvas. Text, effects,
// camera motion and blade transforms are never downsampled with the assets.
// cameraAt: 로비처럼 카메라를 영웅이 아닌 고정된 월드 지점에 둘 때 쓴다. 영웅 중심으로 넓게 그린 뒤
// 화면을 옮겨 붙이므로, 영웅을 화면 가운데에 두고 짠 그리기 코드를 그대로 쓴다.
function drawPlayerSkillOverlays(ctx, actorObj, ax, ay, camera, width, height, time) {
  if (!actorObj || actorObj.lobby) return;
  const sk = actorObj.skills || {};
  if (sk.fervorStacks > 0) {
    const stacks = Math.min(25, sk.fervorStacks);
    const pips = Math.ceil(stacks / 5);
    ctx.save();
    for (let i = 0; i < pips; i++) {
      ctx.fillStyle = '#fde047';
      ctx.strokeStyle = '#78350f';
      ctx.lineWidth = 1;
      const px = ax + 28, py = ay + 12 - i * 6;
      ctx.fillRect(px, py, 8, 4);
      ctx.strokeRect(px, py, 8, 4);
    }
    ctx.restore();
  }
  if (Array.isArray(sk.gambleFx) && sk.gambleFx.length) {
    ctx.save();
    ctx.font = 'bold 12px monospace, sans-serif';
    ctx.textAlign = 'center';
    let idx = 0;
    for (const gx of sk.gambleFx) {
      if (gx.until <= time) continue;
      const alpha = Math.max(0, Math.min(1, (gx.until - time) / 400));
      const sx = gx.x != null ? width / 2 + gx.x - camera.x : ax;
      const sy = (gx.y != null ? height / 2 + gx.y - camera.y : ay - 42) - idx * 16;
      idx++;
      ctx.globalAlpha = alpha;
      const text = gx.kind === 'slot' ? `[${(gx.data?.reels || []).map(r => r === 'sword' ? '검' : r === 'bolt' ? '⚡' : '♥').join(' ')}]`
        : gx.kind === 'd20' ? `D20: ${gx.roll}`
        : gx.kind === 'coin' ? (gx.mode === 'edge' ? '동전 섬!' : gx.mode === 'heads' ? '앞면!' : '뒷면!')
        : gx.kind === 'card' ? (gx.rule === 'gold' ? '황금 타임!' : gx.rule === 'allIn' ? '올인 광풍!' : gx.rule === 'blackjack' ? '블랙잭 처형!' : gx.rule === 'bust' ? '파산 위기!' : gx.rule === 'jackpot777' ? '럭키 777!!' : '')
        : gx.kind === 'casinoSurvive' ? '파산 대폭발!'
        : gx.kind === 'dice' ? `주사위 ${gx.roll}`
        : gx.kind === '777' ? '777!' : '';
      if (text) {
        ctx.fillStyle = '#09151d';
        ctx.fillText(text, sx + 1, sy + 1);
        ctx.fillStyle = gx.kind === 'd20' && gx.roll === 1 ? '#c084fc'
          : gx.kind === 'card' ? ((gx.rule === 'gold' || gx.rule === 'jackpot777') ? '#fff04a' : gx.rule === 'allIn' ? '#ff5e92' : gx.rule === 'blackjack' ? '#4bf5d2' : '#ffb347')
          : gx.kind === 'casinoSurvive' ? '#6ef79e' : '#fde047';
        ctx.fillText(text, sx, sy);
      }
    }
    ctx.restore();
  }
}

export default function draw(ctx, me, size, time, reduced, {deathElapsed, holdDeathPose = false, zoomScale = 1, cameraAt = null} = {}) {
  if (!size.width || !size.height) return;
  drawState.activeSkinId = (me?.runMetaState ?? getMetaState()).equippedSkin ?? null;
  drawState.activeArmorId = (me?.runMetaState ?? getMetaState()).equippedArmor ?? null;
  drawState.activeSkinTime = reduced ? null : time;
  drawState.casinoBlackjack = me?.combatState?.casinoRule === 'blackjack';
  const zoom = arenaZoom(size) * zoomScale;
  const pointerScale = finePointer?.matches ? 1.75 : 1;
  drawState.renderPlayers=map.playerMotion.sample(time);drawState.renderEnemies=map.enemyMotion.sample(time);
  const enemyStatusTime=map.enemyMotion.stampAt(time)??map.serverNow();
  const activeBoss=me&&deathElapsed===undefined&&!cameraAt&&drawState.renderEnemies.find(e=>e.tier==='boss'&&e.hp>0&&!(e.spawnUntil>enemyStatusTime));
  if(activeBoss){
    const id=bossEncounterId(activeBoss);
    if(drawState.bossIntro?.id!==id)drawState.bossIntro={id,at:time,name:ENEMY_NAMES[activeBoss.type]||activeBoss.type};
  }
  let view = size, viewShift = null;
  if (me && cameraAt) {
    const ox = (me.pos.x - cameraAt.x) * zoom, oy = (me.pos.y - cameraAt.y) * zoom, ax = Math.abs(ox), ay = Math.abs(oy);
    viewShift = {x: ox - ax, y: oy - ay};
    view = {width: size.width + 2 * ax, height: size.height + 2 * ay, dpr: size.dpr};
  }
  const world = zoom === 1 ? view : {width: view.width / zoom, height: view.height / zoom, dpr: size.dpr};
  if(me && deathElapsed === undefined){
    // Interpolation may otherwise visually merge bodies even when the server's
    // newer positions are separated. Keep this correction cosmetic and keep
    // the local camera/player anchored; no collision damage is decided here.
    const halfW = world.width / 2 + 250, halfH = world.height / 2 + 250;
    const mx = me.pos.x, my = me.pos.y;
    const visual=[{id:me.id,kind:'player',x:mx,y:my,r:me.r,fixed:true}];
    for(let i=0;i<drawState.renderEnemies.length;i++){
      const e=drawState.renderEnemies[i];
      if(e.hp>0&&!(e.spawnReadyAt>enemyStatusTime)&&!e.passThrough&&!hasIntangibleBody(e)&&Math.abs(e.x-mx)<=halfW&&Math.abs(e.y-my)<=halfH)visual.push(e);
    }
    for(let i=0;i<drawState.renderPlayers.length;i++){
      const p=drawState.renderPlayers[i];
      if(p._id!==me.id&&p.hp>0&&Math.abs(p.x-mx)<=halfW&&Math.abs(p.y-my)<=halfH){
        p.kind='player';
        visual.push(p);
      }
    }
    separateBodies(visual,{impulses:false,iterations:8,mode:me.mode});
  }
  syncFrameLookups(drawState.renderEnemies, time);
  ctx.save();
  if(!reduced&&!holdDeathPose){
    const recent=drawState.effects.filter(fx=>['impact','kill','hurt','shockwave'].includes(fx.type)&&time-fx.born<150);
    if(recent.length){const fx=recent[recent.length-1],fade=1-(time-fx.born)/150,force=fx.type==='hurt'?3:fx.type==='kill'?2.5:1.2;ctx.translate(Math.sin(time*.13)*force*fade,Math.cos(time*.17)*force*fade);}
  }
  if (viewShift) ctx.translate(viewShift.x, viewShift.y);
  if (zoom !== 1) ctx.scale(zoom, zoom);
  drawState.hideEnemyWarnings=!!holdDeathPose;
  drawState.hideHealthBars=!!cameraAt;
  try{drawWorld(ctx, me, world, time, reduced, deathElapsed, holdDeathPose, pointerScale);}
  finally{drawState.hideEnemyWarnings=false;drawState.hideHealthBars=false;}
  if (!me) {ctx.restore();return;}
  ctx.textAlign='center';
  if(!holdDeathPose)drawState.effects.forEach(fx => {
    const blocked=fx.type==='shield'&&fx.blocked;
    if(fx.type==='levelUp'||(!blocked&&(me.lobby||!fx.text)))return;
    const t = Math.max(0, time - fx.born) / 1000;
    const alpha = Math.max(0, 1 - t);
    if(alpha<=0.01)return;
    const tx = Math.round(world.width / 2 + fx.x - me.pos.x);
    const ty = Math.round(world.height / 2 + fx.y - me.pos.y - 54 - (reduced ? 0 : t * 30));
    if(tx<-80||tx>world.width+80||ty<-80||ty>world.height+80)return;
    const impact=fx.type==='impact'||fx.type==='kill'||fx.type==='hurt';
    ctx.globalAlpha = alpha;
    if(blocked){
      sprite(ctx,'variant:shield',tx-10,ty-16,20,20);
      return;
    }
    ctx.font=fx.type==='burn'?'bold 13px system-ui, sans-serif':impact?'bold 18px system-ui, sans-serif':fx.type==='level'?'bold 20px system-ui, sans-serif':'12px system-ui, sans-serif';
    ctx.fillStyle='#071018';
    ctx.fillText(fx.text, tx, ty + 1.5);
    ctx.fillStyle=fx.type==='hurt'?'#ff9b87':fx.type==='kill'?'#fff0b8':fx.type==='burn'?'#ff9a52':'#e6c87f';
    ctx.fillText(fx.text, tx, ty);
  });
  ctx.globalAlpha = 1;
  ctx.restore();
  if (deathElapsed === undefined && !cameraAt){
    drawLowHealthEdge(ctx,size,me,time,reduced);
    bossBar(ctx,size,me,zoom,time,reduced,pointerScale);
    drawPickupPointers(ctx,size,me,zoom,time,reduced,pointerScale);
    drawGoldenPointers(ctx,size,me,zoom,time,reduced,pointerScale);
    if(activeBoss)drawBossIntro(ctx,size,time,reduced);
  }
}

export function drawEffectSample(ctx,{hazards,zones,walls},size,time,reduced){
  const camera={id:'effect-sample',pos:{x:size.width/2,y:size.height/2}};
  if(hazards){
    drawHazards(ctx,camera,size,time,reduced,{at:time,list:hazards},false,false);
    drawHazards(ctx,camera,size,time,reduced,{at:time,list:hazards},false,true);
  }
  if(zones||walls)drawSkillZones(ctx,camera,size,time,reduced,{at:time,list:zones,walls});
}

// Enemy lab (bestiary page): draw one simulation with the in-game renderer.
// `scene` is a /lab/state entry received at performance.now() `at`; the view
// is centred between the dummy player and the enemy, zoomed by `zoom`.
export function drawLabScene(ctx,scene,size,time,{at=time,zoom=1,reduced=false,simple=false,enemies:sampledEnemies=null,dummy:sampledDummy=null,player=null,projectiles=null,camera=null,cameraMode='player',dt=1/60,delay=0,showBladeHitboxes=false,floorPreview='auto',swordSkin}={}){
  const meta=player?.runMetaState ?? getMetaState();
  drawState.activeSkinId = swordSkin === undefined ? meta.equippedSkin ?? null : swordSkin;
  drawState.activeArmorId = meta.equippedArmor ?? null;
  drawState.activeSkinTime = reduced ? null : time;
  ctx.fillStyle='#111e24';ctx.fillRect(0,0,size.width,size.height);
  if(!scene)return;
  const world={width:size.width/zoom,height:size.height/zoom};
  const ahead=Math.min(.18,Math.max(0,(time-at)/1000));
  const enemies=sampledEnemies||(scene.enemies||[]).map(e=>({...e,x:e.x+(e.vx||0)*ahead,y:e.y+(e.vy||0)*ahead,angle:e.angle+(e.angularVelocity??2.7)*ahead,fuseLeft:Number.isFinite(e.fuseLeft)?Math.max(0,e.fuseLeft-ahead*1000):e.fuseLeft}));
  const d=player?{x:player.pos.x,y:player.pos.y,vx:player.speed.x*30,vy:player.speed.y*30,r:player.r,sw_angle:player.sw_angle,sw_r:player.sw_r,sw_w:player.sw_w,sw_h:player.sw_h}
    :(sampledDummy||{...scene.dummy,x:scene.dummy.x+(scene.dummy.vx||0)*ahead,y:scene.dummy.y+(scene.dummy.vy||0)*ahead,sw_angle:scene.dummy.sw_angle+3.1*ahead});
  const subject=enemies.find(e=>e.type===scene.type)||d;
  let cx=0,cy=0;
  if(cameraMode==='player'){
    const tx=d.x,ty=d.y;
    if(camera){
      if(!camera.ready){camera.x=tx;camera.y=ty;camera.ready=true;}
      else{const k=1-Math.exp(-10*Math.min(.1,Math.max(0,dt)));camera.x+=(tx-camera.x)*k;camera.y+=(ty-camera.y)*k;}
      cx=camera.x;cy=camera.y;
    }else{cx=tx;cy=ty;}
  }else if(cameraMode==='enemy'){
    cx=subject.x;cy=subject.y;
  }else if(cameraMode==='mid'){
    const tx=(d.x+subject.x)/2,ty=(d.y+subject.y)/2;
    if(camera){
      if(!camera.ready){camera.x=tx;camera.y=ty;camera.ready=true;}
      else{const k=1-Math.exp(-8*Math.min(.1,Math.max(0,dt)));camera.x+=(tx-camera.x)*k;camera.y+=(ty-camera.y)*k;}
      cx=camera.x;cy=camera.y;
    }else{cx=tx;cy=ty;}
  }
  const me={id:'lab-camera',pos:{x:cx,y:cy}};
  const saved=drawState.renderEnemies;drawState.renderEnemies=enemies;
  syncFrameLookups(enemies, time);
  ctx.save();ctx.scale(zoom,zoom);
  // Floor grid batched into a single path so dozens of thumbnails stay fast.
  ctx.strokeStyle='#1c2f37';ctx.lineWidth=1/zoom;ctx.beginPath();
  for(let gx=Math.floor((cx-world.width/2)/80)*80;gx<cx+world.width/2;gx+=80){const x=world.width/2+gx-cx;ctx.moveTo(x,0);ctx.lineTo(x,world.height);}
  for(let gy=Math.floor((cy-world.height/2)/80)*80;gy<cy+world.height/2;gy+=80){const y=world.height/2+gy-cy;ctx.moveTo(0,y);ctx.lineTo(world.width,y);}
  ctx.stroke();
  const fxReduced=reduced||simple;
  const labStatusTime=Number.isFinite(scene.t)?scene.t+time-at:Date.now();
  if(!simple){
    if(floorPreview.startsWith('field:')){
      drawFieldTerrain(ctx,{x:cx,y:cy},world,floorPreview.slice(6));
    }else if(floorPreview.startsWith('arena:')){
      const bossKey=floorPreview.slice(6);
      drawFieldTerrain(ctx,{x:cx,y:cy},world,bossKey);
      const previewRing=scene.bossRing&&scene.bossRing.boss===bossKey?scene.bossRing:{boss:bossKey,x:0,y:0,r:560,obstacles:[]};
      drawBossArena(ctx,me.pos,world,time,fxReduced,previewRing,labStatusTime,bossKey);
    }else{
      const autoTheme=scene.stageTheme||scene.bossRing?.boss||themeOf(scene.type)||'swordsaint';
      drawFieldTerrain(ctx,{x:cx,y:cy},world,autoTheme);
      drawBossArena(ctx,me.pos,world,time,fxReduced,scene.bossRing,labStatusTime,scene.stageTheme);
    }
  }
  const hitCamera={x:cx,y:cy};
  const slamPalette=(player?activeSwordEffects():swordSkinEffects.default).slam;
  drawSolidGroundSlams(ctx,hitCamera,world,time,fxReduced,slamPalette);
  for(const orb of scene.orbs||[]){
    if(orb.kind==='chest')drawChest(ctx,orb,world.width/2+orb.x-cx,world.height/2+orb.y-cy,time,fxReduced);
  }
  drawHazards(ctx,me,world,time,fxReduced,{list:scene.hazards||[],at:at+delay},showBladeHitboxes);
  const dx=world.width/2+d.x-cx,dy=world.height/2+d.y-cy;
  const hero=player?player:{id:`lab-dummy-${scene.type}`,pos:{x:d.x,y:d.y},r:d.r,hp:1,hpmax:1,speed:{x:(d.vx||0)/30,y:(d.vy||0)/30},sw_angle:d.sw_angle,sw_r:d.sw_r,sw_w:d.sw_w,sw_h:d.sw_h,blades:[]};
  drawState.playerAnchor={id:hero.id,pos:hero.pos};
  const zoneOwner=player||{id:'lab-dummy',pos:hero.pos};
  drawFateFloorWorld(ctx,hero.pos||{x:hero.x,y:hero.y},{x:cx,y:cy},world.width,world.height,time,fxReduced);
  const skillZones={list:scene.skillZones,walls:scene.walls,decoys:scene.decoys,tamedVariants:scene.tamedVariants,at,bladeOwner:zoneOwner.id};
  if(skillZones.list?.length||skillZones.walls?.length||skillZones.decoys?.length||skillZones.tamedVariants?.length)
    drawSkillZones(ctx,me,world,time,fxReduced,skillZones,zoneOwner);
  if(player){
    drawChronoField(ctx,player,world.width/2+player.pos.x-cx,world.height/2+player.pos.y-cy,time,fxReduced);
    drawGravityField(ctx,player,world.width/2+player.pos.x-cx,world.height/2+player.pos.y-cy,time,fxReduced);
    drawDetachedBlades(ctx,player,{x:cx,y:cy},world,time,fxReduced);
    drawState.effects.forEach(fx=>{
      if(fx.type!=='levelUp')return;
      const pos=fx.targetId===player.id?player.pos:fx;
      drawPixelLevelUpAura(ctx,world.width/2+pos.x-cx,world.height/2+pos.y-cy,Math.max(0,time-fx.born),fxReduced,fx.seed);
    });
  }
  const statusDelay=player?0:delay;
  const fieldSlow=player?player.hazardSlow<1:hazardForces((scene.hazards||[]).map(h=>({
    ...h,armIn:h.armIn-(time-at-statusDelay),left:h.left-(time-at-statusDelay),
  })),d.x,d.y,d.r).slow<1;
  drawHitContacts(ctx,hitCamera,world.width,world.height,time,fxReduced,false,hero);
  actor(ctx,hero,true,dx,dy,time,fxReduced,{debuffs:player?scene.dummy?.debuffs:d.debuffs,debuffNow:labStatusTime-statusDelay,fieldSlow,skinId:drawState.activeSkinId,skillZones});
  if(showBladeHitboxes){
    drawPlayerBladeBounds(ctx,hero,dx,dy);
    const pb=playerHurtbox(dx,dy,hero.r||25);
    ctx.save();
    ctx.strokeStyle='rgba(110,235,255,0.9)';ctx.lineWidth=1.5;
    ctx.beginPath();ctx.ellipse(pb.x,pb.y,pb.rx,pb.ry,0,0,Math.PI*2);ctx.stroke();
    ctx.restore();
  }
  drawState.lastEnemyList=enemies;
  drawEnemyTethers(ctx,enemies,me,world,time,fxReduced);
  drawOrder(enemies).forEach(e=>drawEnemy(ctx,e,me,world,time,fxReduced,labStatusTime-delay,hero,showBladeHitboxes));
  drawHazards(ctx,me,world,time,fxReduced,{list:scene.hazards||[],at:at+delay},showBladeHitboxes,true);
  if(showBladeHitboxes){
    ctx.save();
    for(const e of enemies){
      if(!(e.hp>0))continue;
      const ex=world.width/2+e.x-cx,ey=world.height/2+e.y-cy;
      const eb=enemyHurtbox(ex,ey,e.r,e.type);
      ctx.strokeStyle='rgba(110,245,160,0.7)';ctx.lineWidth=1;ctx.setLineDash([4,3]);
      ctx.beginPath();ctx.arc(ex,ey,e.r||20,0,Math.PI*2);ctx.stroke();
      ctx.strokeStyle='rgba(255,115,85,0.92)';ctx.lineWidth=1.5;ctx.setLineDash([]);
      ctx.beginPath();ctx.ellipse(eb.x,eb.y,eb.rx,eb.ry,0,0,Math.PI*2);ctx.stroke();
    }
    ctx.restore();
  }
  drawSkillZones(ctx,me,world,time,fxReduced,skillZones,zoneOwner,true);
  drawHoundBlades(ctx,hero,dx,dy,time,fxReduced);
  drawPlayerSkillOverlays(ctx,hero,dx,dy,hitCamera,world.width,world.height,time);
  const renderTime=time-delay;
  for(const shot of projectiles?projectiles.list||[]:scene.projectiles||[]){
    if(shot.firstSeenAt>renderTime||shot.endedAt<=renderTime)continue;
    const pos=projectiles?shotAt(shot,renderTime):{x:shot.x+shot.vx*ahead,y:shot.y+shot.vy*ahead};
    const x=world.width/2+pos.x-cx,y=world.height/2+pos.y-cy;
    drawProjectile(ctx,shot,x,y,isSwordsaintWave(shot)?renderTime:time,fxReduced,false,shotTint(shot,player),{variantTime:time,showBladeHitboxes});
  }
  feedback(ctx,hitCamera,world.width,world.height,time,fxReduced,slamPalette);
  drawHitContacts(ctx,hitCamera,world.width,world.height,time,fxReduced,true);
  ctx.textAlign='center';
  drawState.effects.forEach(fx=>{
    const blocked=fx.type==='shield'&&fx.blocked;
    if(fx.type==='levelUp'||(!blocked&&!fx.text))return;
    const t=Math.max(0,time-fx.born)/1000;
    const alpha=Math.max(0,1-t);
    if(alpha<=0.01)return;
    const tx=Math.round(world.width/2+fx.x-cx),ty=Math.round(world.height/2+fx.y-cy-44-(fxReduced?0:t*28));
    const impact=fx.type==='impact'||fx.type==='kill'||fx.type==='hurt';
    ctx.globalAlpha=alpha;
    if(blocked){
      sprite(ctx,'variant:shield',tx-10,ty-16,20,20);
      return;
    }
    ctx.font=impact?'bold 18px system-ui, sans-serif':'bold 13px system-ui, sans-serif';
    ctx.fillStyle='#071018';ctx.fillText(fx.text,tx,ty+1.5);
    ctx.fillStyle=fx.type==='hurt'?'#ff9b87':fx.type==='kill'?'#fff0b8':fx.type==='shield'?'#b8dcff':'#e6c87f';
    ctx.fillText(fx.text,tx,ty);
  });
  ctx.globalAlpha=1;
  trails.forEach((trail,id)=>{if(time-trail.seen>1000)trails.delete(id);});
  ctx.restore();
  drawState.renderEnemies=saved;
  const boss=enemies.find(e=>e.tier==='boss'&&e.hp>0&&!(e.spawnUntil>labStatusTime-delay));
  if(boss){
    const group=enemies.filter(e=>e.hp>0&&(e.id===boss.id||(boss.type==='gatekeeper'&&e.id===boss.pairId)));
    const health=group.reduce((n,e)=>n+e.hp,0),maximum=boss.hpmax*(boss.type==='gatekeeper'?2:1);
    const isVariant=group.some(hasEnemyVariant);
    const x=isVariant?22:8,w=size.width-x-8;
    ctx.fillStyle='#3a1a18';ctx.fillRect(x,8,w,5);
    drawHealthFill(ctx,`lab-boss:${boss.id}`,x,8,w,5,health,maximum,isVariant?variantHealthColor(group.find(hasEnemyVariant)):HEALTH_COLOR,time,fxReduced,combinedDotDamage(group));
    drawHealthTicks(ctx,x,8,w,5,10,5);
    if(boss.armor>1)drawVulnerableBar(ctx,x,8,w,5,time,fxReduced);
    if(isVariant)drawVariantHealthMark(ctx,x,10.5,group.find(hasEnemyVariant));
  }
  drawRouletteOverlays(ctx,size.width,size.height,time,fxReduced);
}
function drawLabPortraitGrid(ctx,size,zoom){
  const world={width:size.width/zoom,height:size.height/zoom};
  ctx.scale(zoom,zoom);
  ctx.strokeStyle='#1c2f37';ctx.lineWidth=1/zoom;ctx.beginPath();
  for(let x=world.width/2%80;x<world.width;x+=80){ctx.moveTo(x,0);ctx.lineTo(x,world.height);}
  for(let y=world.height/2%80;y<world.height;y+=80){ctx.moveTo(0,y);ctx.lineTo(world.width,y);}
  ctx.stroke();
  return world;
}

function variantPreviewPose(kind,time,reduced){
  switch(kind){
    case 'big':
    case 'swift':
    case 'golden': {
      const angle=time/640,swift=kind==='swift';
      return {x:Math.sin(angle)*(swift?51:29),y:Math.sin(angle*2)*8,vx:Math.cos(angle)*(swift?175:62),vy:Math.cos(angle*2)*20};
    }
    case 'frenzy':
      return {phase:reduced||time%1600>780?'shoot':'hunt'};
    case 'shadow':
      return {hiddenLeft:reduced?650:Math.max(0,1200-time%4000)};
    case 'rift': {
      const age=reduced?1490:time%3000,from=-44,to=44;
      if(age<1650)return {x:from,riftTo:{x:to,y:-12},riftWarnMs:600,riftLeft:age>=1050?1650-age:0};
      return {x:to,y:-12,riftFromX:from,riftFromY:0,riftAge:Math.min(450,age-1650)};
    }
    case 'shield':
      // Faces one way: the shield only turns when the enemy turns in play.
      return {facing:-.4,blockFlash:!reduced&&time%2800<250};
    case 'gravity':
      return {};
    default:
      return {};
  }
}

export function drawLabPortrait(ctx,info,size,onReady,preview){
  ctx.fillStyle='#111e24';ctx.fillRect(0,0,size.width,size.height);
  if(!info)return;
  const {time=0,reduced=true,player}=preview||{};
  if(player){
    if(onReady&&sprites.knight.complete===false)sprites.knight.addEventListener('load',onReady,{once:true});
    const age=time%3400,burning=reduced||(age>=450&&age<2750);
    ctx.save();
    const world=drawLabPortraitGrid(ctx,size,1.55);
    actor(ctx,player,true,world.width/2,world.height/2,time,reduced,{debuffNow:time,debuffs:burning?{burn:Infinity}:undefined});
    drawHoundBlades(ctx,player,world.width/2,world.height/2,time,reduced);
    ctx.restore();
    return;
  }
  enemySprites();
  const type=info.type;
  const art=enemyArtKey({type});
  if(!sprites[art]&&type!=='spinner'){const sp=createEnemySprite(art);if(sp)sprites[art]=sp;}
  if(onReady){
    const needed=[sprites[art]||sprites.enemy,sprites[`enemy-weapon:${type}`],sprites[`enemy-sheet:${art}`]];
    for(const img of needed)if(img?.complete===false)img.addEventListener('load',onReady,{once:true});
  }
  const r=(info.r||24)*(info.variant==='big'?1.35:info.variant==='swift'?.7:1);
  const extent=type==='spinner'?Math.max(r*2,r+SPINNER_BLADE[0]+SPINNER_BLADE[2]/2):enemySpriteExtent(art,r)*1.35;
  const zoom=preview?1.55:Math.min(1.35,Math.max(.38,(Math.min(size.width,size.height)*.36)/Math.max(16,extent)));
  ctx.save();
  const world=drawLabPortraitGrid(ctx,size,zoom);
  const me={id:'lab-portrait',pos:{x:0,y:0}};
  const dummyEnemy={id:`portrait-${type}`,type,tier:info.tier||'normal',x:0,y:0,r,hp:info.hp||100,hpmax:info.hp||100,vx:0,vy:0,angle:.5,facing:-Math.PI/2,phase:'hunt',big:info.variant==='big',variant:info.variant!=='big'?info.variant:undefined};
  if(preview)Object.assign(dummyEnemy,variantPreviewPose(info.variant,time,reduced));
  drawEnemy(ctx,dummyEnemy,me,world,time,reduced);
  ctx.restore();
}
