import bladedancerUrl from './assets/pixel/bladedancer.png';
import scrapperUrl from './assets/pixel/scrapper.png';
import gardenerUrl from './assets/pixel/gardener.png';
import sabreSentinelUrl from './assets/pixel/sabre-sentinel.png';
import slagWardenUrl from './assets/pixel/slag-warden.png';
import ventKeeperUrl from './assets/pixel/vent-keeper.png';
import sporeShepherdUrl from './assets/pixel/spore-shepherd.png';
import gateMarshalUrl from './assets/pixel/gate-marshal.png';
import echoDrummerUrl from './assets/pixel/echo-drummer.png';
import galeHunterUrl from './assets/pixel/gale-hunter.png';
import mortarHermitUrl from './assets/pixel/mortar-hermit.png';
import plateStrikerUrl from './assets/pixel/plate-striker.png';
import forgeTurretUrl from './assets/pixel/forge-turret.png';
import smithUrl from './assets/pixel/smith.png';
import bogrootUrl from './assets/pixel/bogroot.png';
import saplingUrl from './assets/pixel/sapling.png';
import {effectArt} from './effectArt';
import {enemySheetArt} from './enemySheetArt';
import {enemyWeaponArt} from './enemyWeaponArt';
import {variantIconUrls} from './variantArt';
import {dotHealthBands,drawDebuffEffects,drawGroundStatus} from './debuffFx';
import {map,shotAt,isSwordsaintWave} from './map';
import {Player} from './object';
import knightUrl from './assets/pixel/knight.png';
import knightWalkUrl from './assets/pixel/knight-walk.png';
import knightDirectionsUrl from './assets/pixel/knight-directions.png';
import knightCastUrl from './assets/pixel/knight-thrust.png';
import knightFallUrl from './assets/pixel/knight-fall.png';
import knightDashUrl from './assets/pixel/knight-dash.png';
import knightHurtUrl from './assets/pixel/knight-hurt.png';
import enemyUrl from './assets/pixel/enemy.png';
import chargerUrl from './assets/pixel/charger.png';
import shellbackUrl from './assets/pixel/shellback.png';
import lancerUrl from './assets/pixel/lancer-body.png';
import lancerSpearUrl from './assets/pixel/lancer-spear.png';
import fleaUrl from './assets/pixel/flea.png';
import bannerUrl from './assets/pixel/banner.png';
import bannerFlagUrl from './assets/pixel/banner-flag.png';
import stalkerUrl from './assets/pixel/stalker.png';
import houndUrl from './assets/pixel/hound.png';
import swordsaintUrl from './assets/pixel/swordsaint-body.png';
import crabUrl from './assets/pixel/crab.png';
import forgeUrl from './assets/pixel/forge.png';
import maestroUrl from './assets/pixel/maestro.png';
import rootcrownUrl from './assets/pixel/rootcrown.png';
import stormrayUrl from './assets/pixel/stormray.png';
import centipedeUrl from './assets/pixel/centipede.png';
import wardenUrl from './assets/pixel/warden.png';
import gatekeeperUrl from './assets/pixel/gatekeeper.png';
import gatekeeperBUrl from './assets/pixel/gatekeeper-b.png';
import gatekeeperCoreUrl from './assets/pixel/gatekeeper-core.png';
import duelistUrl from './assets/pixel/duelist.png';
import alchemistUrl from './assets/pixel/alchemist.png';
import sicklerUrl from './assets/pixel/sickler-body.png';
import shroomUrl from './assets/pixel/shroom.png';
import lanternUrl from './assets/pixel/lantern.png';
import leechUrl from './assets/pixel/leech.png';
import bellUrl from './assets/pixel/bell.png';
import cannonUrl from './assets/pixel/cannon.png';
import resobellUrl from './assets/pixel/resobell.png';
import knotUrl from './assets/pixel/knot.png';
import stakeUrl from './assets/pixel/stake.png';
import balloonPartUrl from './assets/pixel/balloon-part.png';
import debrisUrl from './assets/pixel/debris.png';
import pillarUrl from './assets/pixel/pillar.png';
import eggUrl from './assets/pixel/egg.png';
import segmentUrl from './assets/pixel/segment.png';
import maskerUrl from './assets/pixel/masker.png';
import decoyUrl from './assets/pixel/decoy.png';
import snailUrl from './assets/pixel/snail.png';
import balloonUrl from './assets/pixel/balloon.png';
import heraldUrl from './assets/pixel/herald.png';
import sculptorUrl from './assets/pixel/sculptor.png';
import salamanderUrl from './assets/pixel/salamander.png';
import skeletonUrl from './assets/pixel/skeleton.png';
import skeletonCoreUrl from './assets/pixel/skeleton-core.png';
import miteUrl from './assets/pixel/mite.png';
import spitterUrl from './assets/pixel/spitter.png';
import bomberUrl from './assets/pixel/bomber.png';
import shotbugUrl from './assets/pixel/shotbug.png';
import rollerUrl from './assets/pixel/roller.png';
import seederUrl from './assets/pixel/seeder.png';
import magnetUrl from './assets/pixel/magnet.png';
import thiefUrl from './assets/pixel/thief.png';
import broodUrl from './assets/pixel/brood.png';
import menderUrl from './assets/pixel/mender.png';
import sabreUrl from './assets/pixel/sabre.png';
import { SWORDSAINT_SKIN, swordsaintKnightArt, swordSkinArt, swordSkinEffects } from './swordSkinArt';
import { drawBladeHitFlash } from './bladeHitFx';
import turretBaseUrl from './assets/pixel/sword-turret-base.png';
import {XP_CLUSTER_ALT, XP_PICKUPS, getXpPickup} from './xpPickups';
import augmentGemUrl from './assets/pixel/augment-gem.png';
import floorUrl from './assets/pixel/floor.png';
import wheelShotUrl from './assets/pixel/effects/wheel.png';
import seedShotUrl from './assets/pixel/effects/seed.png';
import glassShotUrl from './assets/pixel/effects/glass.png';
import featherShotUrl from './assets/pixel/effects/feather.png';
import spitShotUrl from './assets/pixel/effects/spit.png';
import spitRedShotUrl from './assets/pixel/effects/spit-red.png';
import lanternShotUrl from './assets/pixel/effects/lantern.png';
import mudShotUrl from './assets/pixel/effects/mud.png';
import frostShotUrl from './assets/pixel/effects/frost.png';
import sparkShotUrl from './assets/pixel/effects/spark.png';
import cannonballShotUrl from './assets/pixel/effects/cannonball.png';
import potionGreenShotUrl from './assets/pixel/effects/potion-green.png';
import potionRedShotUrl from './assets/pixel/effects/potion-red.png';
import potionBlueShotUrl from './assets/pixel/effects/potion-blue.png';
import crescentUrl from './assets/pixel/effects/crescent.png';
import phoenixUrl from './assets/pixel/effects/phoenix.png';
import impactUrl from './assets/pixel/effects/impact.png';
import rootBurstUrl from './assets/pixel/effects/root-burst.png';
import rootStrandUrl from './assets/pixel/effects/root-strand.png';
import rootBogUrl from './assets/pixel/effects/root-bog.png';
import groundSlamUrl from './assets/pixel/effects/ground-slam.png';
import forgeSlamUrl from './assets/pixel/effects/forge-slam.png';
import forgeFlameUrl from './assets/pixel/effects/forge-flame.png';
import flameJetUrl from './assets/pixel/effects/flame-jet.png';
import burrowStrikeUrl from './assets/pixel/effects/burrow-strike.png';
import rhythmBarUrl from './assets/pixel/effects/rhythm-bar.png';
import resonanceRippleUrl from './assets/pixel/effects/resonance-ripple.png';
import windWispUrl from './assets/pixel/effects/wind-wisp.png';
import seedTrapUrl from './assets/pixel/effects/seed-trap.png';
import potionSplashUrl from './assets/pixel/effects/potion-splash.png';
import flameJetAnimationUrl from './assets/pixel/effects/flame-jet-animation.png';
import rootBurstAnimationUrl from './assets/pixel/effects/root-burst-animation.png';
import resonanceRippleAnimationUrl from './assets/pixel/effects/resonance-ripple-animation.png';
import {HAZARD_FRAME_COUNTS,hazardFrame} from './hazardAnimation';
import {createEnemySprite,NEW_ENEMY_ART} from './enemyArt';
import {ENEMY_NAMES} from './enemyNames';
import {LEVEL_UP_DURATION,drawLevelUpAura} from './levelUpEffect';
import ghostTrailFx from './ghostTrailFx';
// Share of a shroom's 450ms teleport during which it is invisible (gone from origin, not yet at arrival).
const SHROOM_HIDE=.35;
const {effectFrame}=require('./effectAnimation');
const {draw:drawReverseAfterimage,silhouette:drawSabreSilhouette}=require('./reverseAfterimage');
const skillZoneFx=require('./skillZoneFx');
const {hazardForces}=require('./hazardGeometry');
const {weaponSpriteWidth,localBladeRects,orbitalBladePose,bladeHazardType,hazardBladePose,shotBladePose}=require('./enemyWeaponGeometry');
const {mainWeaponType,playerWeaponType,playerWeaponFrame,sabreSlices,preparePlayerWeapon}=require('./playerWeaponGeometry');
const {drawDefenseFx}=require('./defenseFx');
const {frameFor:enemyMotionFrame,sheetKey:enemyMotionSheet,applyBodyMotion,trackEnemyMotion,drawEnemyMotionFx,phaseAge:enemyPhaseAge}=require('./enemyMotion');
const {drawShieldBubble,drawShieldShatter}=require('./shieldFx');
const {chargeTelegraph,modifiers,AUGMENT_VALS,SKILLS,SPELLS,prismBoomerangColors}=require('./gameRules');
const {CROSS_SCAR_SWING}=require('./skillBook');
const {getMetaState}=require('./metaStore');
// Colour of a shot the player sent back (반사): its owner's colour.
function shotTint(shot,me){
  if(shot.owner!=='player')return null;
  const owner=shot.by&&me&&shot.by!==String(me.id)?(map.playerList||[]).find(p=>String(p._id)===shot.by):null;
  return (owner&&owner.color)||(me&&me.color)||null;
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
// 중력장: slow/crush field.
function drawGravityField(ctx,p,x,y,time,reduced){
  if(!p||!(p.hp>0)||!modifiers(p.augments).gravity)return;
  const pulse=reduced?.5:.5+.5*Math.sin(time/500);
  const {radius}=AUGMENT_VALS.gravity;
  paintPixelEffect(ctx,x,y,radius+6,pixels=>{
    if(paintProcessedEffect(pixels,'art392',0,0,radius*64/29,time,{reduced,alpha:.8}))return;
    circle(pixels,0,0,radius,`rgba(130,190,255,${.04+.025*pulse})`,`rgba(160,210,255,${.28+.18*pulse})`,1.8);
  });
}
const {separateBodies,hasIntangibleBody}=require('./bodyPhysics');
const {circleRadius,ringRadius}=require('./hazardGeometry');
const {drawBossArena}=require('./arenaArt');
const {drawFieldTerrain}=require('./terrainArt');
const {worldLimit}=require('./gameRules');
const {bookVisuals}=require('./skillCasts');

const sprites = {};
Object.entries({
  ...Object.fromEntries(Object.entries(swordSkinArt).map(([key,art])=>[key,art.url])),
  ...Object.fromEntries(Object.entries(swordsaintKnightArt).map(([key,url])=>[`${SWORDSAINT_SKIN}:${key}`,url])),
  ...Object.fromEntries(Object.entries(effectArt).map(([key,spec])=>[key,spec.url])),
  ...Object.fromEntries(Object.entries(enemySheetArt).map(([key,spec])=>[`enemy-sheet:${key}`,spec.url])),
  ...Object.fromEntries(Object.entries(enemyWeaponArt).map(([key,spec])=>[`enemy-weapon:${key}`,spec.url])),
  knight: knightUrl, knightWalk: knightWalkUrl, knightDirections: knightDirectionsUrl,
  knightCast: knightCastUrl, knightFall: knightFallUrl,
  knightDash: knightDashUrl, knightHurt: knightHurtUrl,
  enemy: enemyUrl, sabre: sabreUrl, turretBase: turretBaseUrl, floor: floorUrl,
  smith: smithUrl,
  bogroot: bogrootUrl,
  sapling: saplingUrl,
  slagWarden: slagWardenUrl,
  ventKeeper: ventKeeperUrl,
  sporeShepherd: sporeShepherdUrl,
  gateMarshal: gateMarshalUrl,
  echoDrummer: echoDrummerUrl,
  galeHunter: galeHunterUrl,
  mortarHermit: mortarHermitUrl,
  plateStriker: plateStrikerUrl,
  forgeTurret: forgeTurretUrl,
  bladedancer: bladedancerUrl,
  scrapper: scrapperUrl,
  gardener: gardenerUrl,
  sabreSentinel: sabreSentinelUrl,
  charger: chargerUrl, stalker: stalkerUrl, bomber: bomberUrl, spitter: spitterUrl,
  mite: miteUrl,
  shellback: shellbackUrl, lancer: lancerUrl, lancerSpear: lancerSpearUrl, flea: fleaUrl,
  banner: bannerUrl, bannerFlag: bannerFlagUrl, hound: houndUrl,
  sickler: sicklerUrl, shroom: shroomUrl, lantern: lanternUrl, leech: leechUrl, bell: bellUrl,
  mender: menderUrl, brood: broodUrl, thief: thiefUrl, magnet: magnetUrl, seeder: seederUrl,
  roller: rollerUrl, shotbug: shotbugUrl,
  skeleton: skeletonUrl, skeletonCore: skeletonCoreUrl, salamander: salamanderUrl, sculptor: sculptorUrl, herald: heraldUrl,
  balloon: balloonUrl, snail: snailUrl, masker: maskerUrl, playerDoll: decoyUrl,
  warden: wardenUrl, gatekeeper: gatekeeperUrl, gatekeeperB: gatekeeperBUrl, gatekeeperCore: gatekeeperCoreUrl, duelist: duelistUrl, alchemist: alchemistUrl,
  swordsaint: swordsaintUrl, crab: crabUrl, forge: forgeUrl, maestro: maestroUrl,
  rootcrown: rootcrownUrl, stormray: stormrayUrl, centipede: centipedeUrl,
  segment: segmentUrl, egg: eggUrl, pillar: pillarUrl, debris: debrisUrl, balloonPart: balloonPartUrl,
  stake: stakeUrl, knot: knotUrl, resobell: resobellUrl, cannon: cannonUrl,
  wheelShot: wheelShotUrl, seedShot: seedShotUrl,
  glassShot: glassShotUrl, featherShot: featherShotUrl,
  spitShot: spitShotUrl, spitRedShot: spitRedShotUrl, lanternShot: lanternShotUrl,
  mudShot: mudShotUrl, frostShot: frostShotUrl, sparkShot: sparkShotUrl, cannonballShot: cannonballShotUrl,
  potionGreenShot: potionGreenShotUrl, potionRedShot: potionRedShotUrl, potionBlueShot: potionBlueShotUrl,
  crescent: crescentUrl, phoenix: phoenixUrl, impact: impactUrl,
  rootBurst: rootBurstUrl, rootStrand: rootStrandUrl, rootBog: rootBogUrl,
  groundSlam: groundSlamUrl,
  forgeSlam: forgeSlamUrl, forgeFlame: forgeFlameUrl,
  flameJet: flameJetUrl, burrowStrike: burrowStrikeUrl, rhythmBar: rhythmBarUrl,
  resonanceRipple: resonanceRippleUrl, windWisp: windWispUrl, seedTrap: seedTrapUrl, potionSplash: potionSplashUrl,
  flameJetAnimation: flameJetAnimationUrl, rootBurstAnimation: rootBurstAnimationUrl,
  resonanceRippleAnimation: resonanceRippleAnimationUrl,
  augmentGem: augmentGemUrl,
  ...Object.fromEntries(XP_PICKUPS.map(tier => [tier.key, tier.url])),
  [XP_CLUSTER_ALT.key]: XP_CLUSTER_ALT.url,
  ...Object.fromEntries(Object.entries(variantIconUrls).map(([key,url])=>[`variant:${key}`,url])),
}).forEach(([key, url]) => {
  const img = new Image();
  img.src = url;
  sprites[key] = img;
});
// Enlarge the source pixel art once with nearest-neighbor sampling. Transform
// those prepared sprites at display resolution so rotation does not re-sample
// a tiny source or quantize the entire world onto a coarse pixel grid.
const scaledSprites = new Map();
// iOS Safari caps total canvas memory and only frees an evicted canvas on GC;
// past the cap getContext('2d') returns null. Zeroing the size frees it now.
function cacheSprite(key, canvas) {
  if (scaledSprites.size >= 512) {
    const oldest = scaledSprites.keys().next().value, old = scaledSprites.get(oldest);
    scaledSprites.delete(oldest);
    if (old) { old.width = 0; old.height = 0; }
  }
  scaledSprites.set(key, canvas);
}
// Read through the cache as least-recently-used: a hit moves to the back, so
// sprites drawn every frame are never the oldest entry evicted (FIFO eviction
// thrashed once many filtered/animated enemies filled the cache).
function cachedSprite(key) {
  const canvas = scaledSprites.get(key);
  if (canvas) { scaledSprites.delete(key); scaledSprites.set(key, canvas); }
  return canvas;
}
let enemySpritesReady = false;
function enemySprites() {
  if (enemySpritesReady) return;
  enemySpritesReady = true;
  if (!sprites.charger) sprites.charger = createEnemySprite("charger");
  for (const type of ['stalker','bomber','spitter','splitter','mite',...NEW_ENEMY_ART]) if (!sprites[type]) sprites[type] = createEnemySprite(type);
}
function drawSabrePixels(ctx,img,sourceX,sourceW,w,h,{sourceRows,rows,stretchBlade}) {
  if (stretchBlade) {
    // Preserve the full blade pattern between the fixed tip and hilt.
    for (let i=0;i<3;i++) {
      const top=Math.round(rows[i]*h/rows[3]);
      const bottom=Math.round(rows[i+1]*h/rows[3]);
      if (bottom>top) {
        ctx.drawImage(img,sourceX,sourceRows[i],sourceW,sourceRows[i+1]-sourceRows[i],0,top,w,bottom-top);
      }
    }
    return;
  }
  const [,bladeStart,bladeEnd,sourceH]=sourceRows;
  const pixelSize=rows[1]/bladeStart;
  const pixelHeight=pixelSize*h/rows[3];
  if (!(pixelHeight>0)) return;
  const bladeRows=bladeEnd-bladeStart;
  const originalRows=Math.min(bladeRows,Math.floor((rows[2]-rows[1])/pixelSize));
  const upperRows=bladeStart+Math.ceil(originalRows/2);
  const lowerRow=bladeEnd-Math.floor(originalRows/2);
  const middleStart=Math.round(upperRows*pixelHeight);
  const middleEnd=Math.round(h-(sourceH-lowerRow)*pixelHeight);
  ctx.drawImage(img,sourceX,0,sourceW,upperRows,0,0,w,middleStart);
  ctx.drawImage(img,sourceX,lowerRow,sourceW,sourceH-lowerRow,0,middleEnd,w,h-middleEnd);

  // Repeat a single cross-section so the original highlights don't form bands.
  const middleRow=bladeStart+Math.floor((bladeRows-1)/2);
  const step=Math.max(1,pixelHeight);
  for (let y=middleStart;y<middleEnd;y+=step) {
    const top=Math.round(y),bottom=Math.min(middleEnd,Math.round(y+step));
    if (bottom>top) ctx.drawImage(img,sourceX,middleRow,sourceW,1,0,top,w,bottom-top);
  }
}
function spriteBucket(size) {
  const n = Math.max(1, Math.ceil(size));
  if (n <= 32) return n;
  const step = 2 ** (Math.floor(Math.log2(n)) - 4);
  return Math.ceil(n / step) * step;
}
function getPreparedSprite(ctx, key, width, height, filter, frame=0, frames=1, slices, bucket=false) {
  const img = sprites[key];
  if (!img || img.complete === false || !(img.naturalWidth || img.width)) return null;
  const sourceW = (img.naturalWidth || img.width) / frames;
  const sourceH = img.naturalHeight || img.height;
  const transform = ctx.getTransform();
  const dpr = Math.hypot(transform.a, transform.b);
  // Snap the cached size up to a ~6% bucket: effects whose size animates every
  // frame (fire-cone flames, growing clouds) otherwise built a new canvas per
  // draw and churned the whole LRU. drawImage scales the bucket to the exact size.
  const exact = slices || !bucket;
  const w = exact ? Math.max(1, Math.round(width * dpr)) : spriteBucket(width * dpr);
  const h = exact ? Math.max(1, Math.round(height * dpr)) : spriteBucket(height * dpr);
  const cacheKey = `${key}:${frame}:${w}:${h}:${filter}${slices?':sliced':''}`;
  let prepared = cachedSprite(cacheKey);
  if (!prepared) {
    prepared = document.createElement('canvas');
    prepared.width = w; prepared.height = h;
    const buffer = prepared.getContext('2d');
    if (!buffer) return null;
    buffer.imageSmoothingEnabled = false;
    if (filter) buffer.filter = filter;
    if (slices) drawSabrePixels(buffer,img,frame*sourceW,sourceW,w,h,slices);
    else if (frames > 1) buffer.drawImage(img, frame * sourceW, 0, sourceW, sourceH, 0, 0, w, h);
    else buffer.drawImage(img, 0, 0, w, h);
    cacheSprite(cacheKey, prepared);
  }
  return prepared;
}
function sprite(ctx, key, x, y, width, height, frame=0, frames=1, slices) {
  const img = sprites[key];
  if (!img || img.complete === false || !(img.naturalWidth || img.width)) return;
  // A NaN/Infinity size would bake a 0x0 canvas that drawImage rejects.
  if (!Number.isFinite(width) || !Number.isFinite(height)) return;
  const sourceW = (img.naturalWidth || img.width) / frames;
  const sourceH = img.naturalHeight || img.height;
  // Keep reconstructed sprite proportions; do not stretch the native pixel grid.
  if (!slices && key !== 'floor') {
    const scale = Math.min(width / sourceW, height / sourceH);
    const fittedW = sourceW * scale, fittedH = sourceH * scale;
    x += (width - fittedW) / 2; y += (height - fittedH) / 2;
    width = fittedW; height = fittedH;
  }
  // A CSS filter on the live canvas is re-run on every draw (the mirror clone's
  // trail drew dozens of filtered blades a frame), so bake it into the cache.
  const filter = typeof ctx.filter === 'string' && ctx.filter !== 'none' ? ctx.filter : '';
  const prepared = getPreparedSprite(ctx, key, width, height, filter, frame, frames, slices, true);
  if (!prepared) return;
  if (filter) {
    ctx.save();
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.filter = 'none';
    ctx.drawImage(prepared, x, y, width, height);
    ctx.restore();
  } else {
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(prepared, x, y, width, height);
  }
}
function spriteSilhouette(ctx, key, x, y, width, height, fill, frame=0, frames=1) {
  const img = sprites[key];
  if (!img || img.complete === false || !(img.naturalWidth || img.width)) return false;
  const sourceW = (img.naturalWidth || img.width) / frames;
  const sourceH = img.naturalHeight || img.height;
  const scale = Math.min(width / sourceW, height / sourceH);
  const fittedW = sourceW * scale, fittedH = sourceH * scale;
  x += (width - fittedW) / 2; y += (height - fittedH) / 2;
  width = fittedW; height = fittedH;
  const transform = ctx.getTransform();
  const dpr = Math.hypot(transform.a, transform.b);
  const w = Math.max(1, Math.round(width * dpr));
  const h = Math.max(1, Math.round(height * dpr));
  const cacheKey = `sil:${key}:${frame}:${w}:${h}:${fill}`;
  let prepared = cachedSprite(cacheKey);
  if (!prepared) {
    prepared = document.createElement('canvas');
    prepared.width = w; prepared.height = h;
    const buffer = prepared.getContext('2d');
    if (!buffer) return false;
    buffer.imageSmoothingEnabled = false;
    buffer.drawImage(img, frame * sourceW, 0, sourceW, sourceH, 0, 0, w, h);
    buffer.globalCompositeOperation = 'source-in';
    buffer.fillStyle = fill;
    buffer.fillRect(0, 0, w, h);
    cacheSprite(cacheKey, prepared);
  }
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(prepared, x, y, width, height);
  return true;
}

// 피의 연료: a red neon glow that follows the knight's silhouette (bloom +
// a thin hot rim), baked once per size so the live canvas only blits it.
const NEON_PAD=20;
function spriteNeon(ctx, key, x, y, width, height, color, rim, frame=0, frames=1) {
  const img = sprites[key];
  if (!img || img.complete === false || !(img.naturalWidth || img.width)) return false;
  const sourceW = (img.naturalWidth || img.width) / frames;
  const sourceH = img.naturalHeight || img.height;
  const scale = Math.min(width / sourceW, height / sourceH);
  const fittedW = sourceW * scale, fittedH = sourceH * scale;
  x += (width - fittedW) / 2; y += (height - fittedH) / 2;
  const transform = ctx.getTransform();
  const dpr = Math.hypot(transform.a, transform.b) || 1;
  const w = Math.max(1, Math.round(fittedW * dpr)), h = Math.max(1, Math.round(fittedH * dpr));
  const pad = Math.round(NEON_PAD * dpr);
  const cacheKey = `neon:${key}:${frame}:${w}:${h}:${color}:${rim}`;
  // A tinted body (burn, frozen...) also tints its glow; bake that filter in
  // too instead of re-running it on the padded bloom every frame.
  const filter = typeof ctx.filter === 'string' && ctx.filter !== 'none' ? ctx.filter : '';
  const filteredKey = filter && `${cacheKey}:${filter}`;
  const baked = filteredKey && cachedSprite(filteredKey);
  if (baked) {
    drawNeonPrepared(ctx, baked, x, y, fittedW, fittedH, pad / dpr);
    return true;
  }
  let prepared = cachedSprite(cacheKey);
  if (!prepared) {
    const sil = document.createElement('canvas');
    sil.width = w; sil.height = h;
    const sctx = sil.getContext('2d');
    prepared = document.createElement('canvas');
    prepared.width = w + pad * 2; prepared.height = h + pad * 2;
    const buffer = prepared.getContext('2d');
    if (!sctx || !buffer) return false;
    sctx.imageSmoothingEnabled = false;
    sctx.drawImage(img, frame * sourceW, 0, sourceW, sourceH, 0, 0, w, h);
    sctx.globalCompositeOperation = 'source-in';
    sctx.fillStyle = color; sctx.fillRect(0, 0, w, h);
    // Bloom: shadows only, the source itself lands far off-canvas.
    const far = (w + pad * 2) * 4;
    buffer.shadowColor = color;
    for (const blur of [pad * .9, pad * .6, pad * .3]) {
      buffer.shadowBlur = blur; buffer.shadowOffsetX = far;
      buffer.drawImage(sil, pad - far, pad);
    }
    buffer.shadowBlur = 0; buffer.shadowOffsetX = 0;
    // Rim: the silhouette nudged outward; the sprite on top hides the inside.
    const sctx2 = sctx;
    sctx2.globalCompositeOperation = 'source-in';
    sctx2.fillStyle = rim; sctx2.fillRect(0, 0, w, h);
    const d = Math.max(1, Math.round(1.6 * dpr));
    for (const [ox, oy] of [[-d,0],[d,0],[0,-d],[0,d],[-d,-d],[d,d],[-d,d],[d,-d]]) buffer.drawImage(sil, pad + ox, pad + oy);
    cacheSprite(cacheKey, prepared);
  }
  if (filter) {
    const tinted = document.createElement('canvas');
    tinted.width = prepared.width; tinted.height = prepared.height;
    const tctx = tinted.getContext('2d');
    if (tctx) {
      tctx.filter = filter;
      tctx.drawImage(prepared, 0, 0);
      cacheSprite(filteredKey, tinted);
      prepared = tinted;
    }
  }
  drawNeonPrepared(ctx, prepared, x, y, fittedW, fittedH, pad / dpr);
  return true;
}
function drawNeonPrepared(ctx, prepared, x, y, fittedW, fittedH, padCss) {
  ctx.save();
  ctx.filter = 'none';
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(prepared, x - padCss, y - padCss, fittedW + padCss * 2, fittedH + padCss * 2);
  ctx.restore();
}
// Lasting states share one look: a neon rim + bloom in the state's color.
// alpha is absolute so the glow stays readable on a faded (stealth) body.
const NEON_TONES={
  stealth:{color:'#2fd8ff',rim:'#8ff0ff',alpha:.75},
  ghost:{color:'#5aa8ff',rim:'#a8dcff',alpha:.8},
  poison:{color:'#a63dff',rim:'#c98bff',alpha:1},
  burn:{color:'#ec3c2e',rim:'#ff785f',alpha:.85},
  bloodFuel:{color:'#ff1a3a',rim:'#ff4d63',alpha:1},
  bossBuff:{color:'#ffaa1a',rim:'#ffd36b',alpha:1},
};
const BLOOD_NEON=NEON_TONES.bloodFuel.color,IGNITE_NEON='#ff7a2a',AOE_NEON='#7fe8ff';
function neonBody(ctx,key,tone,x,y,width,height,time,reduced,frame=0,frames=1){
  const t=NEON_TONES[tone];if(!t)return;
  const pulse=reduced?1:.8+.2*Math.sin(time/170);
  const filter=ctx.filter;
  ctx.save();ctx.globalCompositeOperation='lighter';ctx.globalAlpha=t.alpha*pulse;
  ctx.filter='none';
  paintPixelEffect(ctx,x+width/2,y+height/2,Math.max(width,height)/2+NEON_PAD+2,pixels=>{
    pixels.filter=filter;
    spriteNeon(pixels,key,-width/2,-height/2,width,height,t.color,t.rim,frame,frames);
  });
  ctx.restore();
}

const TAU = Math.PI * 2;
let effects = [];
let lastPlayer = null;
// The drawn knight, so an absorbed area flies into where the hero is now.
let absorbAnchor = null;
let renderPlayers=[];
let renderEnemies=[];
let renderEnemyById = new Map();
let recentRecoilByTarget = new Map();
let recentFlashIds = new Set();
const recentBleedIds = new Set();
const crystalHashCache = new Map();
// 로비 배경 전투에서는 체력 막대를 그리지 않는다.
let hideHealthBars = false;
const KILL_ORB_HEIGHT = 38;
const ORB_ART={chip:'xp-chip',gem:'xp-gem',super:'xp-cluster',elite:'xp-crown'};
const ORB_HEIGHT={chip:38,gem:44,super:50,elite:56};
const enemyHealth = new Map();
const healthTrails = new Map();
const spitterTints = new Map();
const maskDashTrails = new Map();
const dashAfterimages = new Map();
const bladeSizes = new Map();
const extraBladeTransitions = new Map();
let bossIntro;
const seenShieldBreaks = new Map();
function syncFrameLookups(enemies, time) {
  for(const [id,trail] of healthTrails)if(time-trail.seen>1800)healthTrails.delete(id);
  for(const [id,tint] of spitterTints)if(time-tint.at>1000)spitterTints.delete(id);
  for(const [id,trail] of maskDashTrails)if(time-trail[trail.length-1].t>=ghostTrailFx.lifetime)maskDashTrails.delete(id);
  for(const [id,poses] of dashAfterimages)if(!poses.length||time-poses[poses.length-1].at>280)dashAfterimages.delete(id);
  for(const [id,pose] of bladeSizes)if(time-pose.at>1000)bladeSizes.delete(id);
  for(const [id,state] of extraBladeTransitions)if(time-state.at>1000)extraBladeTransitions.delete(id);
  for(const [key,points] of swordSaintRibbons){
    const last=points[points.length-1];
    if(time<last.t||time-last.t>SWORDSAINT_RIBBON_GAP_MS)swordSaintRibbons.delete(key);
  }
  renderEnemyById.clear();
  for (let i = 0; i < enemies.length; i++) renderEnemyById.set(enemies[i].id, enemies[i]);
  recentRecoilByTarget.clear();
  recentFlashIds.clear();
  recentBleedIds.clear();
  for (let i = effects.length - 1; i >= 0; i--) {
    const fx = effects[i];
    if (time - fx.born >= 150 || fx.targetId == null) continue;
    recentFlashIds.add(fx.targetId);
    if (fx.type === 'bleed') recentBleedIds.add(fx.targetId);
    if ((fx.type === 'impact' || fx.type === 'kill') && !recentRecoilByTarget.has(fx.targetId)) {
      recentRecoilByTarget.set(fx.targetId, fx);
    }
  }
}
export function resetEffects() {
  effects = [];
  trails.clear();
  swordSaintRibbons.clear();
  lastPlayer = null;
  absorbAnchor = null;
  enemyHealth.clear();
  healthTrails.clear();
  spitterTints.clear();
  maskDashTrails.clear();
  dashAfterimages.clear();
  bladeSizes.clear();
  extraBladeTransitions.clear();
  bossIntro=null;
  seenShieldBreaks.clear();
  renderEnemyById.clear();
  recentRecoilByTarget.clear();
  recentFlashIds.clear();
}
export function resumeEffects(pausedAt, now) {
  for (const effect of effects) effect.born += Math.max(0, now - Math.max(pausedAt, effect.born));
}
export function addEffect(type, pos, text = '', born = performance.now()) {
  if(type==='heal'&&effects.some(fx=>fx.type==='heal'&&born-fx.born>=0&&born-fx.born<350))return;
  // Rapid XP rewards can cross several levels; keep one level-up burst active.
  if(type==='levelUp')effects=effects.filter(fx=>fx.type!==type||fx.targetId!==pos.id);
  const fx={type,...pos,x:pos.x,y:pos.y,targetId:pos.id,nx:pos.nx||0,ny:pos.ny||0,text,born,seed:Math.random()*TAU};
  if(type==='kill'||pos.bladeContact){
    const rendered=renderEnemyById.get(pos.id);
    fx.enemyBody=pos.enemyBody?{...rendered,...pos.enemyBody,variant:pos.enemyBody.variant}:rendered;
  }
  effects.push(fx);
  if (effects.length > 80) effects.shift();
}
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
// Release: the same circle bursts at the struck enemy, bomber-style blast art
// recolored to the player's ice blue, with a solid edge at the exact radius.
function drawAoeRelease(ctx,x,y,r,elapsed,seed,reduced){
  const t=elapsed/AOE_RELEASE_MS,grow=1-(1-Math.min(1,t/.3))**3,fade=1-t,rad=r*(.2+.8*grow);
  ctx.save();
  if(t<.16){const k=1-t/.16;circle(ctx,x,y,r*.35*(1+.6*(1-k)),`rgba(255,255,255,${.85*k})`);}
  const glow=ctx.createRadialGradient(x,y,rad*.25,x,y,rad);
  glow.addColorStop(0,`rgba(${AOE_HERO.join(',')},${.1*fade})`);glow.addColorStop(1,`rgba(${AOE_HERO.join(',')},${.38*fade})`);
  circle(ctx,x,y,rad,glow);
  ctx.save();ctx.filter='hue-rotate(175deg) saturate(1.3) brightness(1.3)';
  paintProcessedEffect(ctx,'bombExplosion',x,y,r*2,elapsed*480/AOE_RELEASE_MS,{left:AOE_RELEASE_MS-elapsed,reduced});
  ctx.restore();
  circle(ctx,x,y,rad,null,`rgba(225,250,255,${fade})`,4*fade+1);
  if(!reduced&&t<.5){
    const k=1-t/.5;ctx.strokeStyle=`rgba(${AOE_HERO.join(',')},${k})`;ctx.lineWidth=2.5*k+.5;ctx.lineCap='round';
    for(let i=0;i<10;i++){const a=seed+i/10*TAU;ctx.beginPath();ctx.moveTo(x+Math.cos(a)*rad*.55,y+Math.sin(a)*rad*.55);ctx.lineTo(x+Math.cos(a)*rad*1.08,y+Math.sin(a)*rad*1.08);ctx.stroke();}
  }
  ctx.restore();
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
function drawTurretGate(ctx,x,y,tx,ty,elapsed,reduced){
  const t=elapsed/GATE_MS,fade=1-t,hero=AOE_HERO.join(',');
  ctx.save();
  circle(ctx,x,y,56*(1-t*.8),null,`rgba(${hero},${fade})`,4*fade+1);
  circle(ctx,x,y,30*(1-t),`rgba(${hero},${.25*fade})`);
  const k=Math.min(1,t/.4);
  if(t<.15)circle(ctx,tx,ty,28*(1+t*3),`rgba(255,255,255,${.8*(1-t/.15)})`);
  circle(ctx,tx,ty,20+50*k,null,`rgba(${hero},${fade})`,4*fade+1);
  if(!reduced){ctx.strokeStyle=`rgba(${hero},${.5*fade})`;ctx.lineWidth=2;ctx.setLineDash([6,10]);ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(tx,ty);ctx.stroke();ctx.setLineDash([]);}
  ctx.restore();
}
function circle(ctx, x, y, r, fill, stroke, width = 1) {
  ctx.beginPath();
  ctx.arc(x, y, Math.max(0, r), 0, TAU);
  if (fill) {ctx.fillStyle = fill; ctx.fill();}
  if (stroke) {ctx.strokeStyle = stroke; ctx.lineWidth = width; ctx.stroke();}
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
// Blade afterimages are sampled from the blade's real recent poses, so a
// reversal, a faster spin or a thrust leaves its own trail. Giant blade has
// no extra effect beyond its size.
const trails=new Map();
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
          const steps=Math.min(4,Math.max(1,Math.ceil(Math.abs(turn)/.07),Math.ceil(Math.abs(next.radius-pose.radius)/14)));
          for(let k=0;k<steps;k++,ghosts++){
            const f=k/steps,age=(time-pose.t)/style.length;
            pixels.save();pixels.rotate(-(pose.angle+turn*f));pixels.globalAlpha*=style.alpha*(1-age)*(1-age);
            paint(pixels,pose.w,pose.h,pose.radius+(next.radius-pose.radius)*f);pixels.restore();
          }
        }
      });
    }
    trail.poses.push({t:time,angle,radius,w,h});
  }
  ctx.save();ctx.rotate(-angle);paintCurrent(ctx,w,h,radius);ctx.restore();
}
let activeSkinId=null;
const activeSwordEffects=()=>swordSkinEffects[activeSkinId]||swordSkinEffects.default;
const SKINNED_CUT_LOOKS=new Set(['iaido','iaidoTrail','crossScar','scarEcho','wallNet','needleRain','needleFlight']);
let activeSkinTime=0;
const SWORDSAINT_SABRE_ROWS=[0,16,40,64];
const SWORDSAINT_RIBBON_MS=235;
const SWORDSAINT_RIBBON_GAP_MS=100;
const swordSaintRibbons=new Map();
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
  const key=activeSkinId===SWORDSAINT_SKIN?'enemy-weapon:swordsaint':activeSkinId;
  return sprites[key]?.naturalWidth?key:'sabre';
}
function paintSabre(ctx,w,h,radius){
  const key=activeSabreSpriteKey();
  const art=swordSkinArt[key];
  const x=-w/2,y=-radius-h/2;
  if(key==='sabre'){
    sprite(ctx,key,x,y,w,h,0,1,sabreSlices(w,h));
    return;
  }
  const {naturalWidth,naturalHeight}=sprites[key];
  const sourceRows=art?[0,naturalHeight/8,art.guardRow,naturalHeight]:SWORDSAINT_SABRE_ROWS;
  const slices=skinSabreSlices(w,h,sourceRows,naturalWidth,Boolean(art));
  if(art?.hueShift&&activeSkinTime!==null&&(!ctx.filter||ctx.filter==='none')){
    const hue=Math.round(((activeSkinTime/10)%360)/15)*15%360;
    ctx.save();
    ctx.filter=`hue-rotate(${hue}deg)`;
    sprite(ctx,key,x,y,w,h,0,1,slices);
    ctx.restore();
    return;
  }
  sprite(ctx,key,x,y,w,h,0,1,slices);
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
    const y=m.b*lx+m.d*ly+m.f-life*26*scale;
    const size=Math.max(1,Math.round((life<.45?3:2)*scale));
    ctx.globalAlpha=baseAlpha*(1-life)*(life<.1?life*10:1)*.95;
    ctx.fillStyle=embers[Math.min(3,Math.floor(life*4+(i%2)*.5))];
    ctx.fillRect(Math.round(x-size/2),Math.round(y-size/2),size,size);
  }
  ctx.restore();
}
function currentSabre(p,paint,highlight=false,time=0,reduced=false,seed=0,skinIgnite){
  const ignite=!highlight&&!!p.combatState?.ignite;
  const color=highlight?'#9cecff':p.combatState?.bloodFuel?BLOOD_NEON:ignite?(skinIgnite?.glow||IGNITE_NEON):p.combatState?.aoeStore?AOE_NEON:null;
  if(!color)return paint;
  return (ctx,w,h,radius)=>{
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
  if(!player.combatState?.mainHidden)draw(main,mainWeaponType(player.combatState?.rps,player.combatState?.glassCrack!=null));
  for(const pose of player.blades||[]){
    if(pose.blade==='main'||pose.visualOnly)continue;
    const type=playerWeaponType(pose.blade,pose,player.r,own);
    if(type)draw(pose,type);
  }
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
  const type=mainWeaponType(p.combatState?.rps,glassCrack!=null);
  const lift=own&&p.iaidoLift;
  const saintRibbon=own&&p.skills&&activeSkinId===SWORDSAINT_SKIN&&type==='sabre'&&!reduced&&!lift;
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
  const paint=paintOverride||(type==='glassSword'?(glassSwordPainters[glassCrack]||paintSabre):playerWeaponPainters[type]);
  const highlight=p.tutorialPhase==='intro'&&!!p.tutorialConfirm;
  const skinIgnite=own&&type==='sabre'?activeSwordEffects().ignite:undefined;
  const paintCurrent=currentOverride||currentSabre(p,paint,highlight,time,reduced,0,skinIgnite);
  trailed(ctx,p.id,angle,radius,drawn.sw_w,height,time,reduced||saintRibbon||!!lift,trailStyle(p,time),paint,paintCurrent);
  if(p.combatState?.rainbow)ctx.restore();
  if(p.combatState?.drill){
    ctx.save();
    ctx.rotate(-angle);
    paintProcessedEffect(ctx,'art462',0,-radius,height,time,
      {angle:-Math.PI/2,height:drawn.sw_w,reduced});
    ctx.restore();
  }
  if(p.combatState?.tipGlow)paintTip(ctx,angle,radius,drawn.sw_w,height,reduced,paint,type);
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
const EXTRA_BLADE_ENTER_MS=100;
const EXTRA_BLADE_EXIT_MS=90;
const EXTRA_BLADE_SPACING_MS=125;
const easeBladeTransition=t=>t*t*(3-2*t);
function paintExtraBlade(ctx,p,b,type,time,reduced,progress=1,active=true){
  if(progress<=0)return;
  const orb=b.blade.startsWith('orb'),key=`${p.id}:${b.blade}`;
  const paint=orb?paintOrb:playerWeaponPainters[type],index=(Number(b.blade.slice(-1))||0)+1;
  const paintCurrent=orb?(c,w,h,r)=>paintOrb(c,w,h,r,time,reduced)
    :active?currentSabre(p,paint,false,time,reduced,index):paint;
  const ease=easeBladeTransition(progress);
  const drawn=progress===1?b:resizeBladePose(b,type,b.sw_w*Math.max(.5,ease),b.sw_h*ease);
  ctx.save();
  ctx.globalAlpha*=ease;
  const radius=p.r+drawn.sw_r;
  const saintRibbon=active&&!orb&&p.skills&&activeSkinId===SWORDSAINT_SKIN&&type==='sabre'&&!reduced;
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
const actorFacing=new Map();
const knightFacing=new WeakMap();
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
function knightBodyKey(key, skinId) {
  if (skinId !== SWORDSAINT_SKIN) return key;
  const skinnedKey = `${SWORDSAINT_SKIN}:${key}`;
  return knightArtReady(skinnedKey) ? skinnedKey : key;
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
  for (let i = effects.length - 1; i >= 0; i--) {
    const effect = effects[i];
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
const HEALTH_COLOR='#e85b57';
const PLAYER_HEALTH_COLOR='#63db78';
const VARIANT_HEALTH_COLOR='#bd92ff';
const VARIANT_HEALTH_COLORS={big:'#b8bcc8',swift:'#4fb0f0',frenzy:'#f82898',fire:'#f86808',frost:'#98e8f8',toxic:'#a850c0',split:'#5f86ac',shadow:'#8a62a0',rift:'#08e8f0',golden:'#f8a818',shield:'#7f9fc0',gravity:'#8b5cf6'};
const variantHealthColor=e=>VARIANT_HEALTH_COLORS[e?.variant||(e?.big?'big':'')]||VARIANT_HEALTH_COLOR;
const hasEnemyVariant=e=>Boolean(e.variant||e.big);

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

const mixHex=(a,b,t)=>{
  const pa=parseInt(a.slice(1),16),pb=parseInt(b.slice(1),16);
  const ch=s=>Math.round(((pa>>s)&255)*(1-t)+((pb>>s)&255)*t);
  return `rgb(${ch(16)},${ch(8)},${ch(0)})`;
};
// Badge tinted after the variant colour instead of a black square, so the icon reads as part of the bar.
function variantBadge(ctx,cx,cy,r,enemy){
  const color=variantHealthColor(enemy);
  ctx.beginPath();ctx.arc(cx,cy,r,0,Math.PI*2);
  ctx.fillStyle=mixHex(color,'#071018',.62);ctx.fill();
  ctx.lineWidth=1.5;ctx.strokeStyle=mixHex(color,'#071018',.15);ctx.stroke();
}
function drawVariantHealthMark(ctx,x,y,enemy){
  const key=`variant:${enemy.variant||(enemy.big?'big':'')}`;
  if(sprites[key]?.complete&&sprites[key].naturalWidth){
    variantBadge(ctx,x-10,y,10.5,enemy);
    sprite(ctx,key,x-19,y-9,18,18);
    return;
  }
  variantBadge(ctx,x-7,y,7.5,enemy);
  ctx.fillStyle=VARIANT_HEALTH_COLOR;
  ctx.beginPath();
  ctx.moveTo(x-7,y-5);
  ctx.lineTo(x-2,y);
  ctx.lineTo(x-7,y+5);
  ctx.lineTo(x-12,y);
  ctx.closePath();ctx.fill();
  ctx.fillStyle='#211232';
  ctx.fillRect(x-8,y-3,2,3);
  ctx.fillRect(x-8,y+1,2,2);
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
  if(shieldNow>0)drawShieldBubble(ctx,p.r+13,time,reduced,{left:shieldEnd===undefined?Infinity:shieldEnd-time});
  if(own){
    skillZoneFx.isolated(ctx,pixels=>{
      drawDefenseFx(pixels,p,time,reduced);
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
  const recoil=effects.find(fx=>fx.targetId===p.id&&['impact','kill'].includes(fx.type)&&time-fx.born<150);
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
    body.key = knightBodyKey(body.key, skinId);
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
  ctx.fillStyle = '#07101899'; ctx.fillRect(-width / 2 + 3, height / 2 - 3, width - 6, 9);
  const flashed = !reduced && ((hurtAge !== null && hurtAge < 50) || effects.some(fx => ['impact','kill'].includes(fx.type) && time-fx.born<150 && (fx.targetId===p.id || Math.hypot(fx.x-p.pos.x,fx.y-p.pos.y)<p.r)));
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
  // One body glow at a time, most urgent state first.
  const tone=stealthed?'stealth':ghost?'ghost':poisoned?'poison':burning?'burn':own&&p.combatState?.bloodFuel?'bloodFuel':bossBuff?'bossBuff':null;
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
  if(!hideHealthBars){ctx.fillStyle = '#061018'; ctx.fillRect(-27, height / 2 + 10, 54, 7);}
  // 유리 대포: the locked part of the bar stays hatched and empty.
  const capRatio=p.hpCapRatio||1;
  if(capRatio<1){
    const x0=-24+capRatio*48,w=(1-capRatio)*48;
    ctx.fillStyle='#2a1a22';ctx.fillRect(x0,height/2+12,w,3);
    ctx.fillStyle='#5a3442';for(let i=0;i<w;i+=4)ctx.fillRect(x0+i,height/2+12,1.5,3);
  }
  const healthColor=own||p.tamed?PLAYER_HEALTH_COLOR:isVariant?variantHealthColor(p):HEALTH_COLOR;
  drawHealthFill(ctx,p.id,-24,height/2+12,48,3,p.hp,p.hpmax,healthColor,time,reduced,debuffs?.dotDamage);
  if(invulnLeft>500)drawCountdownBar(ctx,-24,height/2+19,48,invulnLeft/5000);
  if(variantEnemy?.goldLeft>0&&!p.tamed)drawCountdownBar(ctx,-24,height/2+17,48,variantEnemy.goldLeft/GOLDEN_LIFE_MS);
  // 피의 연료 폭주 burns health it pays back when the buff ends; show that refund ahead of the fill.
  const refundFrac=own?Math.max(0,Math.min(1-health,(p.overdriveRefund||0)/p.hpmax)):0;
  if(refundFrac>0){
    ctx.globalAlpha=reduced?.55:.4+.25*Math.sin(time/140);
    ctx.fillStyle='#ff8a7a';ctx.fillRect(-24+health*48,height/2+12,refundFrac*48,3);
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
// Golden life left as a draining bar under the health bar; lifeMs matches VARIANTS.golden in variants.js.
const GOLDEN_LIFE_MS=8000;
function drawCountdownBar(ctx,x,y,w,fraction){
  const ratio=Math.max(0,Math.min(1,fraction));
  ctx.fillStyle='#071018';ctx.fillRect(x,y,w,3);
  ctx.fillStyle='#ffd45a';ctx.fillRect(x,y,w*ratio,3);
}
function drawHealthFill(ctx,id,x,y,w,h,hp,max,color,time,reduced,dots){
  if(hideHealthBars||!(max>0))return;
  const health=Math.max(0,Math.min(1,hp/max));
  let trail=healthTrails.get(id);
  if(!trail||trail.max!==max||time<trail.seen||time-trail.seen>900||health>trail.health){
    trail={health,from:health,max,at:time,seen:time};
    healthTrails.set(id,trail);
  }
  const elapsed=Math.max(0,Math.min(1,(time-trail.at-90)/280));
  const previous=trail.health+(trail.from-trail.health)*(1-elapsed)**3;
  if(health<trail.health){trail.from=previous;trail.at=time;trail.health=health;}
  trail.seen=time;
  if(!reduced&&previous>health){
    ctx.fillStyle=time-trail.at<90?'#ffe7cf':'#d38e78';
    ctx.fillRect(x+w*health,y,w*(previous-health),h);
  }
  ctx.fillStyle=color;ctx.fillRect(x,y,w*health,h);
  for(const band of dotHealthBands(dots,max,health)){
    ctx.fillStyle=band.color;
    ctx.fillRect(x+w*band.start,y,w*band.width,h);
  }
}
function combinedDotDamage(enemies){
  const total={};
  for(const e of enemies){
    for(const [kind,damage] of Object.entries(e.debuffs?.dotDamage||{}))total[kind]=(total[kind]||0)+damage;
  }
  return total;
}
function drawVulnerableBar(ctx,x,y,w,h,time=0,reduced=true){
  const alpha=reduced?.92:.7+.3*Math.sin(time/120);
  ctx.save();
  ctx.strokeStyle=`rgba(255,130,86,${alpha})`;ctx.lineWidth=1.5;
  ctx.strokeRect(x-1,y-1,w+2,h+2);
  ctx.restore();
}
const BOMB_RADIUS=155;
// Every enemy attack uses the same warning language: a dashed warm outline
// whose fill rises as the strike approaches, then a solid flash while it can
// hurt. Only the tint changes for non-damaging fields (frost, wind, magnet).
const HAZARD_TINT={fire:'255,140,60',poison:'170,110,210',frost:'150,215,255',wind:'190,220,240',trap:'230,200,120',echo:'255,200,120',chain:'255,170,120',marker:'230,220,180',saintSlam:'232,184,64',rift:'90,235,255',frenzy:'255,110,200',heal:'114,225,147'};
const ELEMENT_TINT={fire:HAZARD_TINT.fire,frost:HAZARD_TINT.frost,toxic:HAZARD_TINT.poison,rift:HAZARD_TINT.rift};
const BOSS_HAZARD_ART={
  gatekeeperCross:'gatekeeperCrack',gatekeeperTwinWave:'gatekeeperCrack',gatekeeperStake:'gatekeeperSlam',
  gatekeeperMagnet:'windWisp',gatekeeperChain:'chain',restMarch:'rhythmBar',maestroPulse:'resonanceRipple',
  maestroFakeBell:'resonanceRipple',maestroFail:'resonanceRipple'
};
// Effects draw at display resolution; the pixel-grid rasterizing pass was rolled back.
function paintPixelEffect(ctx,x,y,reach,paint){
  ctx.save();ctx.translate(x,y);
  try{return paint(ctx);}finally{ctx.restore();}
}
function drawPixelGroundStatus(ctx,effects,now,time,reduced,geometry){
  if(!(effects?.root>now||effects?.frozen>now||(!geometry.ignoreSlow&&(geometry.fieldSlow||effects?.slow>now))))return;
  paintPixelEffect(ctx,0,geometry.feet,geometry.radius*1.3+5,pixels=>{
    drawGroundStatus(pixels,effects,now,time,reduced,{...geometry,feet:0});
  });
}
function drawPixelDebuffs(ctx,effects,now,time,reduced,geometry){
  if(!geometry.vulnerable&&!geometry.fieldSlow&&!Object.values(effects||{}).some(until=>until>now))return;
  const reach=Math.max(-geometry.top,geometry.feet,geometry.side,geometry.burnRadius*1.8)+60;
  paintPixelEffect(ctx,0,0,reach,pixels=>drawDebuffEffects(pixels,effects,now,time,reduced,geometry));
}
function arrowPath(ctx,length,width){
  const head=Math.min(length*.42,Math.max(24,width*.9)),shaftLen=Math.max(0,length-head),hw=width/2,headW=width*.82;
  ctx.beginPath();
  ctx.moveTo(0,-hw);
  ctx.lineTo(shaftLen,-hw);
  ctx.lineTo(shaftLen,-headW);
  ctx.lineTo(length,0);
  ctx.lineTo(shaftLen,headW);
  ctx.lineTo(shaftLen,hw);
  ctx.lineTo(0,hw);
  ctx.closePath();
}
function hazardShape(ctx,h,radius){
  ctx.beginPath();
  if(h.kind==='circle')ctx.arc(0,0,h.r,0,TAU);
  else if(h.kind==='line'&&h.arrow){ctx.save();ctx.rotate(h.angle);arrowPath(ctx,h.length,h.width);ctx.restore();}
  else if(h.kind==='line'){ctx.save();ctx.rotate(h.angle);ctx.rect(0,-h.width/2,h.length,h.width);ctx.restore();}
  else if(h.kind==='cone'){
    if((h.spread||0)>=TAU-.02)ctx.arc(0,0,h.length,0,TAU);
    else{ctx.moveTo(0,0);ctx.arc(0,0,h.length,h.angle-h.spread/2,h.angle+h.spread/2);ctx.closePath();}
  }
  else if(h.kind==='ring'){
    const gaps=h.gapCount||1,step=TAU/gaps,inner=Math.max(0,radius-h.band/2),outer=radius+h.band/2;
    const gap=h.gapSize||0,angle=h.gapAngle||0;
    if(!gap){
      ctx.arc(0,0,outer,0,TAU);ctx.closePath();
      if(inner>0){ctx.moveTo(inner,0);ctx.arc(0,0,inner,TAU,0,true);ctx.closePath();}
      return;
    }
    for(let g=0;g<gaps;g++){
      const a0=angle+g*step+gap/2,a1=angle+(g+1)*step-gap/2;
      if(a1<=a0)continue;
      ctx.moveTo(Math.cos(a0)*outer,Math.sin(a0)*outer);
      ctx.arc(0,0,outer,a0,a1);
      if(inner>0)ctx.arc(0,0,inner,a1,a0,true);
      else ctx.lineTo(0,0);
      ctx.closePath();
    }
  }
}
// Player skill areas use cool ally tints (own: teal, others: violet) so they
// never read as enemy warnings. Support fields (sanctuary, banner) are green.
// `me` centres the view; `hero` owns the zones (the Lab passes its own
// camera, zone list and knight).
function paintEffectArt(ctx,key,x,y,width,angle,alpha,frame=0,frames=1,height=width,pixel=false) {
  const image=sprites[key];
  if(!image?.complete||!image.naturalWidth)return false;
  ctx.save();
  ctx.translate(x,y);
  ctx.rotate(angle);
  ctx.globalAlpha*=alpha;
  if(pixel){
    const scale=Math.min(width/image.naturalWidth,height/image.naturalHeight);
    const w=image.naturalWidth*scale,h=image.naturalHeight*scale;
    ctx.imageSmoothingEnabled=false;
    ctx.drawImage(image,-w/2,-h/2,w,h);
  }else sprite(ctx,key,-width/2,-height/2,width,height,frame,frames);
  ctx.restore();
  return true;
}


function paintProcessedEffect(ctx,key,x,y,size,age=0,options={}){
  const spec=effectArt[key];
  if(!spec)return false;
  const frame=options.frame??effectFrame(spec,age,options);
  return paintEffectArt(ctx,key,x,y,size,options.angle||0,options.alpha??1,
    frame+(options.group||0)*spec.frames,spec.frames*(spec.groups||1),options.height);
}

export function drawNativeEffectSampleSprite(ctx,key,x,y,width,age,{height=width,alpha=1,reduced=false,left}={}){
  const image=sprites[key],spec=effectArt[key];
  if(!image?.naturalWidth||!spec)return;
  const sourceWidth=image.naturalWidth/(spec.frames*(spec.groups||1));
  const sourceHeight=image.naturalHeight;
  const scale=Math.min(width/sourceWidth,height/sourceHeight);
  const w=sourceWidth*scale,h=sourceHeight*scale;
  ctx.save();
  ctx.globalAlpha*=alpha;
  ctx.imageSmoothingEnabled=false;
  ctx.drawImage(image,effectFrame(spec,age,{reduced,left})*sourceWidth,0,sourceWidth,sourceHeight,x-w/2,y-h/2,w,h);
  ctx.restore();
}

export function loadEffectSampleSprites(keys){
  return Promise.allSettled(keys.map(key=>sprites[key]?.decode?.()));
}

const CHEST_ART={gambler:'gamblerChest',mystery:'mysteryBox',vending:'vendingMachine'};
const chestArt=orb=>CHEST_ART[orb.vending?'vending':orb.mystery?'mystery':'gambler'];

function followAnchor(owner,hero,me){
  for(const p of [hero,me])if(p&&p.pos&&p.id===owner)return p.pos;
  for(let i=0;i<renderPlayers.length;i++){const p=renderPlayers[i];if(p._id===owner&&Number.isFinite(p.x))return p;}
  return null;
}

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

function drawSkillZones(ctx,me,size,time,reduced,source=map.skillZones,hero=me,foreground=false){
  const sz=source||{list:[]},elapsed=Math.max(0,time-(sz.at||time));
  const screen=(x,y)=>[size.width/2+x-me.pos.x,size.height/2+y-me.pos.y];
  for(const raw of sz.list||[]){
    if((raw.look==='miniKing')!==foreground)continue;
    const z={...raw,age:(raw.age||0)+elapsed,armIn:raw.armIn-elapsed,left:raw.left-elapsed};
    if(z.left<0)continue;
    if(raw.impactAge!=null&&['miniKing','allyStake','shadowSoul','eraOfTurret'].includes(z.look))z.impactAge=raw.impactAge+elapsed;
    if(z.vx||z.vy){const ahead=Math.min(elapsed,150,z.moveLeft!=null?Math.max(0,z.moveLeft):150);z.x+=(z.vx||0)*ahead;z.y+=(z.vy||0)*ahead;}
    if(z.follow){
      // Caster-attached fields (서리 갑주, 칼날비, 깃발…) ride the knight as
      // drawn, not the server's last snapshot: the local hero is the
      // client-predicted position, others the interpolated one.
      const anchor=followAnchor(z.owner,hero,me);
      if(anchor){z.x=anchor.x;z.y=anchor.y;}
    }
    if(foreground){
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
    const paint=(target)=>skillZoneFx.draw(target,z,{tint,skinCut,reduced,time,paintSilhouette:spriteSilhouette,paintArt:paintEffectArt,paintFx:paintProcessedEffect,paintAfterSpin:(c,zone)=>paintAfterSpin(c,zone,reduced),paintBlade:paintExtendedSabre,paintGhost:(c,opts={})=>{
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
    const jitter=reduced?0:(Math.sin(time/55)*1.4);
    ctx.save();ctx.translate(x+jitter,y);ctx.globalAlpha*=.82*fade;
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
    if(!(d.flag||d.mirror)&&sprites.playerDoll?.complete){
      const dollH=60,dollW=dollH*(sprites.playerDoll.naturalWidth/sprites.playerDoll.naturalHeight||.75);
      sprite(ctx,'playerDoll',-dollW/2,-dollH/2,dollW,dollH);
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
const PRISM_BOOMERANG_COLORS=['#ff5a4a','#ff9a3a','#ffe14a','#7fe3ff','#5b78ff','#c46bff'];
// 프리즘 부메랑: on the way back the boomerang carries a two-colour halo.
function paintPrismBoomerang(ctx,c,time,reduced){
  const pair=prismBoomerangColors(c.turn),r=Math.max(20,(c.sw_h||60)*.95),spin=reduced?0:time/140;
  ctx.save();
  ctx.lineCap='round';
  for(let i=0;i<2;i++){
    const a=spin+i*Math.PI;
    ctx.globalAlpha=.55;ctx.strokeStyle=PRISM_BOOMERANG_COLORS[pair[i]];ctx.lineWidth=7;
    ctx.beginPath();ctx.arc(0,0,r,a,a+Math.PI*.8);ctx.stroke();
    ctx.globalAlpha=.9;ctx.strokeStyle='#ffffff';ctx.lineWidth=1.5;
    ctx.beginPath();ctx.arc(0,0,r,a+.15,a+Math.PI*.65);ctx.stroke();
  }
  ctx.restore();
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
    if(kind==='clone'){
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
      if((me.augments||[]).includes('prismBoomerang'))paintPrismBoomerang(ctx,c,time,reduced);
      if((me.augments||[]).includes('boomerangMagnet'))paintProcessedEffect(ctx,'art664',0,0,180,time,{reduced});
    }
    const type=playerWeaponType(c.blade,c,me.r,augments);
    const key=`${me.id}:${c.blade}`,radius=me.r+c.sw_r;
    const saintRibbon=me.skills&&activeSkinId===SWORDSAINT_SKIN&&type==='sabre'&&!reduced;
    if(saintRibbon)drawSwordSaintRibbon(ctx,key,c,c,radius,time);
    else swordSaintRibbons.delete(key);
    const basePaint=playerWeaponPainters[type]||paintSabre;
    const paint=c.wild&&WILD_BOOMERANG_MARK[c.wild]?paintWildBoomerang(basePaint,c.wild):basePaint;
    if(c.wild&&WILD_BOOMERANG_FILTER[c.wild])ctx.filter=WILD_BOOMERANG_FILTER[c.wild];
    if(me.skills?.returnCatchAt && time - me.skills.returnCatchAt < 300){
      paintProcessedEffect(ctx,'art665',0,0,72,time-me.skills.returnCatchAt,{reduced});
    }
    trailed(ctx,key,c.sw_angle,radius,c.sw_w,c.sw_h,time,reduced||saintRibbon,{length:kind==='boomerang'?90:120,alpha:.3},paint);
    ctx.filter='none';
    if(kind==='turret'&&me.combatState?.tipGlow)paintTip(ctx,c.sw_angle,me.r+c.sw_r,c.sw_w,c.sw_h,reduced);
    ctx.restore();
  }
}
const HAZARD_IMPACT_START={
  bombExplosion:3, crabBombard:2, gatekeeperSlam:1, magnetSlam:2, mortarImpact:1,
  rootShockwave:1, sporeBurst:1,
};
function hazardEffectFrame(key,spec,age,options){
  if(!spec)return 0;
  const first=HAZARD_IMPACT_START[key]||0;
  if(!first)return effectFrame(spec,age,options);
  if(options.reduced)return first;
  return first+effectFrame({...spec,frames:spec.frames-first},age,options);
}
function hazardSprite(h,reduced){
  const animated=`${h.art}Animation`;
  const key=sprites[animated]?.naturalWidth?animated:h.art;
  const image=sprites[key],spec=effectArt[key],age=-h.armIn;
  if(image?.complete&&image.naturalWidth){
    if(spec){
      const matchLifetime=['forgeSlam','burrowStrike','rootWave','rootShockwave','sporeBurst'].includes(h.art);
      const frame=hazardEffectFrame(h.art,spec,age,{reduced,left:matchLifetime?h.left:undefined});
      return {key,frame,frames:spec.frames};
    }
    const frame=hazardFrame(h.art,age,h.left,reduced);
    if(key===animated&&frame!==null)return {key,frame,frames:HAZARD_FRAME_COUNTS[h.art]};
  }
  return {key:h.art,frame:0,frames:1};
}

function drawSaintSlamArt(ctx,h,radius,reduced){
  const age=-h.armIn,options={left:h.left,reduced};
  ctx.save();
  hazardShape(ctx,h,radius);
  ctx.clip();
  ctx.fillStyle='rgba(10,7,14,.6)';ctx.fillRect(-9999,-9999,19998,19998);
  ctx.filter='hue-rotate(140deg) saturate(1.7) brightness(.95)';
  if(h.kind==='cone'){
    const width=h.length*1.6,height=width*72/80;
    ctx.rotate(h.angle+Math.PI/2);
    paintProcessedEffect(ctx,'saintSlamImpact',0,-height*(59/72-.5),width,age,{...options,height});
  }else if(h.kind==='ring'){
    const gaps=h.gapCount||1,step=TAU/gaps,arc=step-h.gapSize;
    const count=Math.max(1,Math.ceil(radius*arc/56)),width=radius*arc/count*1.22;
    const edge=radius+h.band*.24;
    for(let g=0;g<gaps;g++){
      const start=h.gapAngle+g*step+h.gapSize/2;
      for(let i=0;i<count;i++){
        const angle=start+(i+.5)*arc/count;
        paintProcessedEffect(ctx,'saintSlamWave',Math.cos(angle)*edge,Math.sin(angle)*edge,width,age,
          {...options,angle:angle+Math.PI/2,height:width/2});
      }
    }
  }
  ctx.restore();
}

function drawGaleWind(ctx,h,reduced){
  const age=Math.max(0,-h.armIn),cone=h.kind==='cone';
  const seed=Math.abs(Math.round(h.x*7+h.y*3))%50;
  ctx.save();ctx.rotate(h.angle||0);
  ctx.globalAlpha=Math.min(1,h.left/260)*Math.min(1,.4+age/110);
  if(cone){
    const half=h.spread/2;
    const g=ctx.createRadialGradient(0,0,h.length*.08,0,0,h.length);
    g.addColorStop(0,'rgba(225,246,255,.32)');g.addColorStop(1,'rgba(190,225,245,.03)');
    ctx.beginPath();ctx.moveTo(0,0);ctx.arc(0,0,h.length,-half,half);ctx.closePath();
    ctx.fillStyle=g;ctx.fill();
    ctx.strokeStyle='rgba(225,247,255,.5)';ctx.lineWidth=1.5;ctx.stroke();
  }else{
    const g=ctx.createLinearGradient(0,0,h.length,0);
    g.addColorStop(0,'rgba(225,246,255,.26)');g.addColorStop(1,'rgba(190,225,245,.06)');
    ctx.fillStyle=g;ctx.fillRect(0,-h.width/2,h.length,h.width);
    ctx.strokeStyle='rgba(225,247,255,.4)';ctx.lineWidth=1.2;ctx.strokeRect(0,-h.width/2,h.length,h.width);
  }
  ctx.lineCap='round';
  const count=cone?16:12;
  for(let i=0;i<count;i++){
    const lane=(i+.5)/count*2-1,p=reduced?(i*.37)%1:(age/(cone?620:780)+i*.317+seed*.1)%1;
    const alpha=Math.sin(Math.PI*p);
    if(alpha<.05)continue;
    const reach=(cone?h.length:h.length)*.3,start=(h.length-reach)*p,curl=(i%2?1:-1)*(cone?.07:h.width*.09);
    ctx.strokeStyle=`rgba(${i%3?'235,250,255':'200,232,248'},${(.8*alpha).toFixed(2)})`;
    ctx.lineWidth=1.4+(i%3)*.8;
    ctx.beginPath();
    if(cone){
      const a=lane*h.spread/2*.9;
      ctx.moveTo(Math.cos(a)*start,Math.sin(a)*start);
      ctx.quadraticCurveTo(Math.cos(a+curl)*(start+reach*.5),Math.sin(a+curl)*(start+reach*.5),Math.cos(a)*(start+reach),Math.sin(a)*(start+reach));
    }else{
      const y=lane*h.width/2*.86;
      ctx.moveTo(start,y);ctx.quadraticCurveTo(start+reach*.5,y+curl,start+reach,y);
    }
    ctx.stroke();
  }
  ctx.restore();
}
function drawResonanceRipple(ctx,h,reduced){
  const age=Math.max(0,-h.armIn),life=Math.max(1,age+h.left),t=Math.min(1,age/life);
  const fade=Math.min(1,h.left/140)*Math.min(1,.5+age/80);
  ctx.save();ctx.globalAlpha=fade;
  const g=ctx.createRadialGradient(0,0,h.r*.1,0,0,h.r);
  g.addColorStop(0,'rgba(255,226,160,.38)');g.addColorStop(.7,'rgba(255,190,110,.2)');g.addColorStop(1,'rgba(255,170,90,.08)');
  circle(ctx,0,0,h.r,g,'rgba(255,238,190,.95)',2.6);
  for(let j=0;j<3;j++){
    const f=reduced?(j+1)/3:(t*1.5+j/3)%1;
    ctx.strokeStyle=`rgba(255,244,210,${(.85*(1-f)).toFixed(2)})`;ctx.lineWidth=3-f*1.6;
    ctx.beginPath();ctx.arc(0,0,h.r*(.22+.74*f),0,TAU);ctx.stroke();
  }
  ctx.fillStyle='rgba(255,246,214,.9)';
  for(let i=0;i<12;i++){
    const a=i*TAU/12+(reduced?0:t*.6);
    ctx.beginPath();ctx.arc(Math.cos(a)*h.r,Math.sin(a)*h.r,i%3?2:3.2,0,TAU);ctx.fill();
  }
  ctx.restore();
}
function drawRhythmStaff(ctx,h,reduced){
  const age=Math.max(0,-h.armIn),life=Math.max(1,age+h.left),t=Math.min(1,age/life);
  const fade=Math.min(1,h.left/160)*Math.min(1,.5+age/70),gap=h.width/6.5;
  ctx.save();ctx.globalAlpha=fade;ctx.rotate(h.angle||0);
  ctx.fillStyle='rgba(34,22,44,.62)';ctx.fillRect(0,-h.width/2,h.length,h.width);
  ctx.strokeStyle='rgba(240,205,120,.85)';ctx.lineWidth=1.6;ctx.strokeRect(0,-h.width/2,h.length,h.width);
  ctx.strokeStyle='rgba(255,236,190,.8)';ctx.lineWidth=1.3;
  for(let i=-2;i<=2;i++){ctx.beginPath();ctx.moveTo(0,i*gap);ctx.lineTo(h.length,i*gap);ctx.stroke();}
  const notes=Math.max(2,Math.floor(h.length/(h.width*.9)));
  ctx.fillStyle='#fff0c8';ctx.strokeStyle='#fff0c8';ctx.lineWidth=1.6;
  for(let k=0;k<notes;k++){
    const x=(k+.6)*h.length/notes,row=((k*3)%5)-2,y=row*gap/2*1;
    ctx.beginPath();ctx.ellipse(x,y,gap*.62,gap*.46,-.35,0,TAU);ctx.fill();
    const up=row>0;
    ctx.beginPath();ctx.moveTo(x+(up?-gap*.58:gap*.58),y);ctx.lineTo(x+(up?-gap*.58:gap*.58),y+(up?gap*2.6:-gap*2.6));ctx.stroke();
  }
  if(!reduced){
    const sx=h.length*t,sw=h.width*.45;
    const g=ctx.createLinearGradient(sx-sw,0,sx+sw,0);
    g.addColorStop(0,'rgba(255,240,200,0)');g.addColorStop(.5,'rgba(255,240,200,.7)');g.addColorStop(1,'rgba(255,240,200,0)');
    ctx.fillStyle=g;ctx.fillRect(Math.max(0,sx-sw),-h.width/2,Math.min(h.length,sx+sw)-Math.max(0,sx-sw),h.width);
  }
  ctx.restore();
}
function drawThornBurst(ctx,h,reduced){
  const age=Math.max(0,-h.armIn),life=Math.max(1,age+h.left),ext=Math.min(1,age/70);
  const fade=Math.min(1,h.left/130);
  ctx.save();ctx.globalAlpha=fade;
  const g=ctx.createRadialGradient(0,0,h.r*.1,0,0,h.r);
  g.addColorStop(0,'rgba(54,86,32,.55)');g.addColorStop(1,'rgba(30,48,20,.08)');
  circle(ctx,0,0,h.r,g,'rgba(200,236,130,.74)',1.8);
  hazardShape(ctx,h,0);ctx.clip();
  const base=h.angle||0;
  for(let layer=0;layer<2;layer++){
    const count=layer?9:13;
    for(let i=0;i<count;i++){
      const a=base+layer*.2+i*TAU/count,len=h.r*(layer?.6:.95+.18*(i%3===0?1:0))*(.55+.45*ext),w=h.r*(layer?.1:.13);
      ctx.save();ctx.rotate(a);
      ctx.beginPath();ctx.moveTo(h.r*.1,-w);ctx.lineTo(len,0);ctx.lineTo(h.r*.1,w);ctx.closePath();
      ctx.fillStyle=layer?'#27401a':'#35541f';ctx.fill();
      ctx.strokeStyle='#a7d36a';ctx.lineWidth=1.2;ctx.stroke();
      ctx.fillStyle='#f4ffd2';
      ctx.beginPath();ctx.moveTo(len*.8,-w*.22);ctx.lineTo(len,0);ctx.lineTo(len*.8,w*.22);ctx.closePath();ctx.fill();
      ctx.restore();
    }
  }
  if(!reduced){
    const t=Math.min(1,age/life);
    ctx.fillStyle='#4a3a22';
    for(let i=0;i<9;i++){
      const a=base*1.7+i*TAU/9,d=h.r*(.4+.7*t),y=Math.sin(Math.PI*t)*-14*(1+i%3*.3);
      ctx.fillRect(Math.cos(a)*d-2,Math.sin(a)*d+y-2,4,4);
    }
  }
  ctx.restore();
}
function drawSlashScar(ctx,h,reduced){
  const age=Math.max(0,-h.armIn),fade=Math.min(1,h.left/900),flash=Math.max(0,1-age/220);
  const radius=h.from,gaps=h.gapCount||1,step=TAU/gaps,open=h.gapSize||0;
  ctx.save();ctx.globalAlpha=fade;ctx.lineCap='round';
  hazardShape(ctx,h,radius);
  ctx.fillStyle='rgba(26,14,20,.78)';ctx.fill();
  ctx.strokeStyle='rgba(255,150,100,.62)';ctx.lineWidth=1.6;ctx.stroke();
  ctx.clip();
  for(let gi=0;gi<gaps;gi++){
    const a0=(h.gapAngle||0)+gi*step+open/2,a1=(h.gapAngle||0)+(gi+1)*step-open/2;
    if(a1<=a0)continue;
    ctx.beginPath();
    ctx.arc(0,0,radius,a0,a1);
    ctx.strokeStyle=`rgba(255,${200+Math.round(40*flash)},${150+Math.round(90*flash)},${(.75+.25*flash).toFixed(2)})`;ctx.lineWidth=3.2+2.5*flash;ctx.stroke();
    ctx.strokeStyle='rgba(255,120,70,.6)';ctx.lineWidth=1.4;
    for(let k=1;k<6;k++){
      const t=k/6,a=a0+(a1-a0)*t,w=h.band*.42*Math.sin(Math.PI*t),s=k%2?1:-1;
      ctx.beginPath();ctx.moveTo(Math.cos(a)*(radius-w*s),Math.sin(a)*(radius-w*s));ctx.lineTo(Math.cos(a+.05)*(radius+w*s),Math.sin(a+.05)*(radius+w*s));ctx.stroke();
    }
  }
  ctx.restore();
}
function drawHazardArt(ctx,h,reduced){
  if(h.art==='galeWind'){drawGaleWind(ctx,h,reduced);return true;}
  if(h.art==='resonanceRipple'&&h.kind==='circle'){drawResonanceRipple(ctx,h,reduced);return true;}
  if(h.art==='rhythmBar'&&h.kind==='line'){drawRhythmStaff(ctx,h,reduced);return true;}
  if(h.art==='thornBurst'){drawThornBurst(ctx,h,reduced);return true;}
  if(h.art==='pendulumScar'&&h.kind==='ring'){drawSlashScar(ctx,h,reduced);return true;}
  if(h.art==='gatekeeperSlam'||h.art==='gatekeeperCrack'){
    const opts={left:h.left,reduced};
    if(h.art==='gatekeeperSlam'){
      circle(ctx,0,0,h.r,'#80b6d51c','#9ac7dd',2.5);
      const age=-h.armIn,frame=hazardEffectFrame(h.art,effectArt.gatekeeperSlam,age,opts);
      paintProcessedEffect(ctx,'gatekeeperSlam',0,0,h.r*2,age,{...opts,frame});
    }else{
      ctx.save();ctx.rotate(h.angle||0);
      ctx.fillStyle='#30455466';ctx.fillRect(0,-h.width/2,h.length,h.width);
      const count=Math.max(1,Math.ceil(h.length/(h.width*2))),span=h.length/count;
      for(let i=0;i<count;i++)paintProcessedEffect(ctx,'gatekeeperCrack',(i+.5)*span,0,span*1.2,-h.armIn,opts);
      ctx.restore();
    }
    return true;
  }
  const {key,frame,frames}=hazardSprite(h,reduced),image=sprites[key];
  if(!image?.complete||!image.naturalWidth||h.kind==='cone'||h.kind==='ring'||h.art==='windWisp')return false;
  const bog=h.art==='rootBog',trap=h.art==='seedTrap';
  const line=h.kind==='line',fire=h.art==='forgeSlam'||h.art==='forgeFlame',rhythm=h.art==='rhythmBar';
  const fade=bog?Math.min(1,h.left/500):line&&!rhythm?Math.min(1,h.left/(fire?120:220)):.8+.2*Math.min(1,h.left/80);
  ctx.save();ctx.globalAlpha=fade;
  hazardShape(ctx,h,0);
  ctx.fillStyle=trap?'#829b3026':bog?'#791e302f':fire?'#ff78223d':rhythm?'#825ba04d':'#ab5c272c';ctx.fill();
  ctx.strokeStyle=trap?'#d0e77ab8':bog?'#ee8798a8':fire?'#ffd09bc9':rhythm?'#e4bcf2be':'#f0c385be';ctx.lineWidth=bog?1:1.5;ctx.stroke();
  if(trap)ctx.clip();
  ctx.rotate(h.angle||0);
  if(bog)ctx.filter='grayscale(1) sepia(1) saturate(4) hue-rotate(302deg) brightness(1.45)';
  if(line){
    // Root frames carry transparent margins: size them so the drawn spikes
    // and strands are only slightly wider than the band that actually hits.
    const height=h.art==='rootWave'?h.width*1.4:h.art==='rootStrand'?h.width*1.7:h.width;
    const count=Math.ceil(h.length/(rhythm?200:h.art==='rootWave'?height*1.33:h.width*3));
    const span=h.length/count;
    for(let i=0;i<count;i++)sprite(ctx,key,i*span,-height/2,span,height,frame,frames);
  }else if(trap){
    const age=Math.max(0,-h.armIn);
    const pop=reduced||age>=220?1:age<120?.35+(age/120)*.85:1.2-((age-120)/100)*.2;
    const size=h.r*2*pop;
    sprite(ctx,key,-size/2,-size/2,size,size,frame,frames);
  }else{
    const size=h.r*(bog||reduced||frames>1?2:1.8+.2*Math.min(1,-h.armIn/65))*(h.art==='rootBurst'?1.4:1);
    sprite(ctx,key,-size/2,-size/2,size,size,frame,frames);
  }
  ctx.restore();
  return true;
}

function drawHazardAccents(ctx,h,radius,reduced){
  const {key,frame,frames}=hazardSprite(h,reduced),image=sprites[key];
  if(!image?.complete||!image.naturalWidth)return;
  const age=-h.armIn;
  ctx.save();
  hazardShape(ctx,h,radius);ctx.clip();
  if(h.kind==='ring'){
    const gaps=h.gapCount||1,step=TAU/gaps,opening=h.gapSize||0;
    const span=step-opening;
    const size=h.band*(h.art==='potionSplash'?1.65:1.85);
    const marks=Math.max(1,Math.min(20,Math.round(radius*span/(size*1.8))));
    for(let g=0;g<gaps;g++)for(let i=0;i<marks;i++){
      const angle=(h.gapAngle||0)+g*step+opening/2+(i+.5)*span/marks;
      paintEffectArt(ctx,key,Math.cos(angle)*radius,Math.sin(angle)*radius,size,angle,.92,frame,frames);
    }
  }else if(h.kind==='cone'){
    const opacity=frames>1?.9:reduced?.88:.82+.14*Math.sin(age/65);
    for(const offset of [-.28,0,.28]){
      const angle=h.angle+offset*h.spread;
      const length=h.length*(offset===0?.96:.8);
      ctx.save();ctx.rotate(angle);
      ctx.globalAlpha=opacity;
      sprite(ctx,key,0,-length*.32,length,length*.64,frame,frames);
      ctx.restore();
    }
  }else if(h.kind==='circle'){
    for(let i=0;i<8;i++){
      const angle=i*TAU/8;
      const progress=reduced?.6:((age/690+i*.23)%1);
      const distance=h.r*(.2+.7*progress);
      paintEffectArt(ctx,key,Math.cos(angle)*distance,Math.sin(angle)*distance,h.r*.31,angle,.32+.43*Math.sin(Math.PI*progress),frame,frames);
    }
  }else if(h.kind==='line'){
    ctx.rotate(h.angle);
    const progress=Math.min(1,age/Math.max(1,h.left+age));
    for(let i=0;i<3;i++){
      const fraction=reduced?(i+1)/4:progress-i*.135;
      if(fraction<0)continue;
      paintEffectArt(ctx,key,h.length*fraction,(i-1)*h.width*.18,h.width*1.65,0,.9-i*.19,frame,frames);
    }
  }
  ctx.restore();
}

function drawGateChain(ctx,h,time,reduced){
  const len=h.length,step=15,count=Math.max(2,Math.round(len/step)),gap=len/count;
  const pulse=reduced?.5:.5+.5*Math.sin(time/90);
  ctx.save();ctx.rotate(h.angle||0);
  ctx.fillStyle=`rgba(255,150,100,${.07+.05*pulse})`;ctx.fillRect(0,-h.width/2,len,h.width);
  ctx.lineCap='round';
  for(let i=0;i<=count;i++){
    const u=i*gap,env=Math.sin(Math.PI*i/count),v=reduced?0:Math.sin(i*.8-time/120)*3*env;
    const flat=i%2===0;
    ctx.save();ctx.translate(u,v);
    ctx.beginPath();ctx.ellipse(0,0,flat?gap*.78:gap*.42,flat?5.5:6.5,0,0,TAU);
    ctx.lineWidth=4.5;ctx.strokeStyle='#2b2f38';ctx.stroke();
    ctx.lineWidth=2.4;ctx.strokeStyle=flat?'#aeb6c4':'#8a93a3';ctx.stroke();
    ctx.lineWidth=.9;ctx.strokeStyle=`rgba(255,${200+pulse*40|0},160,${.55+.35*pulse})`;
    ctx.beginPath();ctx.ellipse(0,-1,flat?gap*.6:gap*.3,3.2,0,Math.PI*1.1,Math.PI*1.9);ctx.stroke();
    ctx.restore();
  }
  ctx.restore();
}
function drawBossHazardEffect(ctx,h,tint,reduced,sharedEdge){
  const key=h.fx,image=sprites[key];
  if(!image?.complete||!image.naturalWidth)return false;
  const age=-h.armIn, angle=h.angle||0, opts={reduced,left:h.left,angle};
  if(h.kind==='circle'&&(key==='pillarMud'||key==='plateStrike')){
    // The perimeter is about 28 px from centre in the mud frames and 26 in the plate frames.
    const artRadius=key==='pillarMud'?28:26;
    ctx.save();hazardShape(ctx,h,0);ctx.clip();
    const drawn=paintProcessedEffect(ctx,key,0,0,h.r*64/artRadius,age,opts);
    ctx.restore();
    return drawn;
  }
  if(key==='crabShellSuture'){
    const distance=h.length*.45;
    return paintProcessedEffect(ctx,key,Math.cos(angle)*distance,Math.sin(angle)*distance,h.length,age,opts);
  }
  hazardShape(ctx,h,0);
  ctx.fillStyle=`rgba(${tint},${h.harmful?.12:.05})`;ctx.fill();
  if(!sharedEdge){
    ctx.strokeStyle=`rgba(${tint},${h.harmful?.9:.45})`;ctx.lineWidth=h.harmful?2:1.2;ctx.stroke();
  }
  // A valveSteam puff can be a circle hazard with no length/spread; it falls through to the generic circle art.
  if(key==='magnetPull'||(key==='valveSteam'&&h.kind!=='circle')){
    const width=h.length*1.08, offset=width*(.5-3/96);
    ctx.save();ctx.clip();
    paintProcessedEffect(ctx,key,Math.cos(angle)*offset,Math.sin(angle)*offset,width,age,
      {...opts,height:2*h.length*Math.sin(h.spread/2)});
    ctx.restore();
  }else if(h.kind==='cone'){
    ctx.save();ctx.clip();
    for(const k of [-.24,0,.24]){
      const direction=angle+k*h.spread,length=h.length*(k===0?1:.85);
      paintProcessedEffect(ctx,key,Math.cos(direction)*length*.46,Math.sin(direction)*length*.46,length,age,
        {...opts,angle:direction,alpha:k===0?1:.55,height:length*56/96});
    }
    ctx.restore();
  }else if(key==='stormWindCurrent'){
    const count=reduced?4:8, inward=h.effect==='pull', swirl=h.effect==='swirl';
    for(let i=0;i<count;i++){
      const direction=i*TAU/count+(swirl&&!reduced?age/450:0);
      const phase=reduced?.5:(age/550+i*.31)%1;
      const distance=h.r*(swirl?.28+.5*((i%2)*.6+.2):.18+.68*(inward?1-phase:phase));
      paintProcessedEffect(ctx,key,Math.cos(direction)*distance,Math.sin(direction)*distance,h.r*.5,age+i*32,
        {...opts,angle:direction+(inward?Math.PI:swirl?Math.PI/2:0),alpha:.55+.4*Math.sin(phase*Math.PI)});
    }
  }else if(key==='centipedePlateImpact'&&h.kind==='circle'){
    // The plate art is a horizontal band; cross two of them so the debris
    // covers the round hit area instead of a strip through it.
    for(const turn of [0,Math.PI/2])paintProcessedEffect(ctx,key,0,0,h.r*2.1,age,{...opts,angle:angle+turn});
  }else if(key==='houndBite'){
    const distance=h.length*.65;
    ctx.save();ctx.clip();
    paintProcessedEffect(ctx,key,Math.cos(angle)*distance,Math.sin(angle)*distance,h.width*2,age,opts);
    ctx.restore();
  }else if(key==='valveShieldSlam'){
    const width=h.length*1.08,distance=h.length*.5;
    paintProcessedEffect(ctx,key,Math.cos(angle)*distance,Math.sin(angle)*distance,width,age,
      {...opts,height:h.width*1.45});
  }else if(h.kind==='line'){
    const count=Math.max(1,Math.ceil(h.length/(h.width*2.2))),span=h.length/count;
    for(let i=0;i<count;i++){
      const distance=(i+.5)*span;
      const height=key==='glassLine'?h.width:undefined;
      paintProcessedEffect(ctx,key,Math.cos(angle)*distance,Math.sin(angle)*distance,span*1.18,age,{...opts,height});
    }
  }else{
    const frame=hazardEffectFrame(key,effectArt[key],age,opts);
    paintProcessedEffect(ctx,key,0,0,h.r*2.15,age,{...opts,frame});
  }
  return true;
}

function drawCombatEffect(ctx,h,reduced){
  const spec=effectArt[h.art],image=sprites[h.art];
  if(!spec||!image?.naturalWidth||h.armIn>0)return;
  const width=h.r*2,angle=h.angle||0;
  const offset=h.art==='crabMuzzle'||h.art==='centipedeGlassFlash'?width*.34:0;
  const height=width*image.naturalHeight*spec.frames/image.naturalWidth;
  paintProcessedEffect(ctx,h.art,Math.cos(angle)*offset,Math.sin(angle)*offset,width,-h.armIn,{reduced,height,angle});
}

function drawPendulumAxe(ctx,h,time,reduced){
  const progress=Math.max(0,Math.min(1,-h.armIn/Math.max(1,h.left-h.armIn)));
  const height=h.length*96/80,left=-height*13.5/96,top=-h.length-height*7/96,width=height/3;
  const key='enemy-weapon:pendulum';
  const glow=WEAPON_VARIANT_GLOW[h.vfx];
  const presence=weaponPresence(h,progress),back=h.sweepReverse?1:-1;
  if(presence.alpha<=.01)return;
  for(let i=reduced||h.armIn>0?0:2;i>=0;i--){
    const step=progress-i*.032;
    if(step<0)continue;
    const angle=h.angle+h.spread*((h.sweepReverse?1-step:step)-.5)+back*.32*presence.cock;
    ctx.save();ctx.rotate(angle+Math.PI/2);
    ctx.globalAlpha*=presence.alpha;
    if(presence.extend!==1)ctx.scale(1,presence.extend);
    if(h.sweepReverse)ctx.scale(-1,1);
    if(i){
      ctx.globalAlpha*=i===1?.34:.15;
      spriteSilhouette(ctx,key,left,top,width,height,glow||'#ffb986');
    }else if(sprites[key]?.naturalWidth){
      if(!reduced){ctx.shadowColor=glow||'#ffbd86';ctx.shadowBlur=h.armIn>0?6:14;}
      withWeaponVariant(ctx,h.vfx,()=>sprite(ctx,key,left,top,width,height),false);
      if(h.armIn<=0){
        ctx.save();
        ctx.globalAlpha*=.24;
        spriteSilhouette(ctx,key,left,top,width,height,glow||'#fff1d7');
        ctx.restore();
      }
    }else{
      ctx.strokeStyle=glow||'#ab7052';ctx.lineWidth=6;
      ctx.beginPath();ctx.moveTo(0,0);ctx.lineTo(0,-h.length);ctx.stroke();
      ctx.fillStyle=glow||'#f0dad1';ctx.strokeStyle='#572d31';ctx.lineWidth=2;
      ctx.beginPath();ctx.moveTo(-4,-h.length);ctx.lineTo(width*.49,top+height*.08);
      ctx.lineTo(width*.54,top+height*.28);ctx.lineTo(width*.3,top+height*.38);
      ctx.lineTo(-4,top+height*.22);ctx.closePath();ctx.fill();ctx.stroke();
    }
    if(!i)drawWeaponVariantFx(ctx,h.vfx,0,top,top+height,width*.3,time,reduced);
    ctx.restore();
  }
}

const bladeSpinClocks=new Map();
// Each snapshot re-bases the countdown with its network jitter; a sweep keeps its own start time and only drifts toward the server's.
function smoothBladeProgress(h,time){
  const implied=time+h.armIn,duration=Math.max(1,h.left-h.armIn);
  let clock=bladeSpinClocks.get(h.id);
  if(!clock||Math.abs(implied-clock.start)>300){clock={start:implied,seen:time};bladeSpinClocks.set(h.id,clock);}
  else{clock.start+=(implied-clock.start)*.04;clock.seen=time;}
  if(bladeSpinClocks.size>48)bladeSpinClocks.forEach((c,id)=>{if(time-c.seen>2000)bladeSpinClocks.delete(id);});
  return Math.max(0,Math.min(1,(time-clock.start)/duration));
}
// Weapons are drawn out at the start of the windup instead of popping in on arm: a quick
// snap out of the hilt (slight overshoot), a held cocked pose, then a fast return to the
// swing start just before it arms. They fade near the end of the swing.
// Visual only: the hit pose (hazardBladePose) is untouched.
const WEAPON_DRAW_MS=110,WEAPON_SET_MS=70,WEAPON_FADE_SHARE=.14;
function weaponPresence(h,progress){
  if(h.armIn>0){
    const total=Math.max(1,h.total||h.armIn),elapsed=Math.max(0,total-h.armIn);
    const drawMs=Math.min(WEAPON_DRAW_MS,total*.35),draw=Math.min(1,elapsed/drawMs);
    // easeOutBack: reaches full length fast and overshoots a touch before settling.
    const c=1.9,back=1+(c+1)*Math.pow(draw-1,3)+c*Math.pow(draw-1,2);
    const setMs=Math.min(WEAPON_SET_MS,total*.25),set=Math.max(0,Math.min(1,h.armIn/setMs));
    return {alpha:Math.min(1,draw*2.5),extend:.3+.7*back,cock:Math.min(1,draw*1.6)*set*set};
  }
  const tail=Math.max(0,Math.min(1,(1-progress)/WEAPON_FADE_SHARE));
  return {alpha:.35+.65*tail,extend:1,cock:0};
}
// Scales the weapon along its length from the hilt end (closest to the wielder).
function extendFromHilt(ctx,radius,length,extend){
  if(extend===1)return;
  const hilt=-radius+length/2;
  ctx.translate(0,hilt);ctx.scale(1,extend);ctx.translate(0,-hilt);
}
function drawHazardBlade(ctx,h,bladeType,time,reduced,showBladeHitboxes){
  const warning=h.armIn>0;
  const progress=warning?0:h.id==null?Math.max(0,Math.min(1,-h.armIn/Math.max(1,h.left-h.armIn))):smoothBladeProgress(h,time);
  const blade=hazardBladePose(h,progress),presence=weaponPresence(h,progress);
  if(presence.alpha<=.01)return;
  const back=blade.mirrored?1:-1,cock=h.kind==='cone'?back*.32*presence.cock:0;
  const ghosts=!reduced&&!warning&&h.kind==='cone'?3:0;
  for(let k=ghosts;k>=0;k--){
    const angle=blade.heading+cock+back*k*.16;
    if(k>0&&Math.abs(angle-h.angle)>h.spread/2)continue;
    ctx.save();ctx.globalAlpha*=presence.alpha*(k?.22/k:1);
    ctx.rotate(angle+Math.PI/2);
    if(blade.mirrored)ctx.scale(-1,1);
    extendFromHilt(ctx,blade.radius,blade.length,presence.extend);
    withWeaponVariant(ctx,h.vfx,()=>paintEnemyWeapon(ctx,blade.type,blade.width,blade.length,blade.radius),!reduced&&k===0&&!warning);
    if(k===0&&!warning)drawWeaponVariantFx(ctx,h.vfx,0,-blade.radius-blade.length/2,-blade.radius+blade.length/2,blade.width/2,time,reduced);
    if(showBladeHitboxes&&k===0&&!warning)strokeEnemyBladeBounds(ctx,blade);
    ctx.restore();
  }
}
function paintHazardGround(ctx,h,radius,{fill,edge,width=3,dashed=false,offset=0,charge=0}){
  skillZoneFx.isolated(ctx,pixels=>{
    hazardShape(pixels,h,radius);
    pixels.fillStyle=fill;pixels.fill();
    if(charge>0){
      pixels.save();pixels.clip();pixels.rotate(h.angle);
      pixels.fillStyle=edge;pixels.globalAlpha*=.42;
      pixels.fillRect(0,-h.width/2,h.length*charge,h.width);
      pixels.restore();
    }
    pixels.setLineDash(dashed?[8,7]:[]);pixels.lineDashOffset=offset;
    pixels.strokeStyle=edge;pixels.lineWidth=width;pixels.stroke();
  });
}
function drawHazardArea(ctx,h,{warning,radius,tint,element,saintSlam,time,reduced}){
  if(warning){
    const total=Math.max(1,h.total||h.armIn),k=Math.max(0,Math.min(1,1-h.armIn/total));
    const warningEdge=element||(h.art==='rootBog'?'255,152,170':saintSlam?'255,222,130':h.harmful?'255,178,139':tint);
    paintHazardGround(ctx,h,radius,{
      fill:`rgba(${tint},${h.harmful?.08+.20*k:.06+.10*k})`,
      edge:`rgba(${warningEdge},${.6+.34*k})`,dashed:true,offset:reduced?0:-time/40,
      charge:h.kind==='line'&&h.bar?k:0,
    });
    if(h.kind==='ring'&&h.from!==h.to){
      paintHazardGround(ctx,h,h.to,{fill:`rgba(${tint},.035)`,edge:`rgba(${tint},.3)`,width:2,dashed:true});
    }
    if(h.bomb){
      // Arcing bomb drop animation from the thrower/porter into the landing circle.
      const sx=Number.isFinite(h.fromX)?h.fromX-h.x:0,sy=Number.isFinite(h.fromY)?h.fromY-h.y:-120;
      const bx=sx*(1-k),by=sy*(1-k)-Math.sin(k*Math.PI)*95;
      const bScale=.7+.45*Math.sin(k*Math.PI);
      circle(ctx,bx,by+12,6*(1-.4*Math.sin(k*Math.PI)),'rgba(7,16,24,.35)');
      circle(ctx,bx,by,8*bScale,'#3a3230','#ff9a5a',2);
      circle(ctx,bx+3*bScale,by-6*bScale,3*bScale,'#fff2a6');
    }
  }else if(h.style==='poison'&&h.kind==='circle'){
    const fade=Math.min(1,Math.max(0,h.left/900));
    if(h.flask&&!reduced&&h.armIn>-260)drawPoisonFlaskBurst(ctx,Math.min(1,-h.armIn/260),h.r);
    const cloudRadius=circleRadius(h,-h.armIn);
    if(cloudRadius<=0)return false;
    const scale=cloudRadius/h.r;
    skillZoneFx.groundDisk(ctx,cloudRadius,`rgba(150,85,200,${.20*fade})`,`rgba(195,135,235,${.58*fade})`);
    {
      const seed=Math.abs(Math.round(h.x*13+h.y*7))%100;
      for(let i=0;i<(reduced?2:6);i++){
        const cycle=reduced?.4:((time/900+seed*.1+i*.19)%1);
        const a=seed+i*1.05,d=cloudRadius*(.2+(i%3)*.24);
        const bx=Math.cos(a)*d,by=Math.sin(a)*d-cycle*10*scale;
        paintProcessedEffect(ctx,'poisonBubble',bx,by,16*scale,cycle*400,{reduced,alpha:fade*.8});
      }
    }
  }else if(h.style==='frost'&&h.kind==='circle'){
    const fade=Math.min(1,Math.max(0,h.left/900));
    skillZoneFx.groundDisk(ctx,h.r,`rgba(150,215,255,${.15*fade})`,`rgba(175,230,255,${.58*fade})`);
    const seed=(h.x*13+h.y*7)%100;
    for(let i=0;i<3;i++){
      const a=seed+i*2.1,d=h.r*(.25+i*.19);
      paintProcessedEffect(ctx,'art398',Math.cos(a)*d,Math.sin(a)*d,h.r*.46,-h.armIn+i*140,{reduced,alpha:.48*fade});
    }
  }else if(h.style==='chain'&&h.kind==='line'){
    const pulse=reduced?.5:.5+.5*Math.sin(time/60);
    hazardShape(ctx,h,radius);
    ctx.fillStyle=`rgba(${tint},${.14+.08*pulse})`;ctx.fill();
    ctx.save();ctx.rotate(h.angle);
    const steps=Math.max(2,Math.ceil(h.length/26));
    for(let i=0;i<steps;i++){
      const u=h.length*(i+.5)/steps,env=Math.sin(Math.PI*(i+.5)/steps);
      const v=reduced?0:Math.sin(i*.9-time/45)*(h.width*.42)*env;
      paintProcessedEffect(ctx,'wardenChain',u,v,h.length/steps*1.2);
    }
    ctx.restore();
  }else if(h.kind==='cone'&&h.sweep){
    const dur=Math.max(1,h.left-h.armIn),f=Math.max(0,Math.min(1,-h.armIn/dur));
    const a0=h.angle-h.spread/2,cur=a0+h.spread*(h.sweepReverse?1-f:f);
    const back=h.sweepReverse?1:-1;
    skillZoneFx.isolated(ctx,pixels=>{
      hazardShape(pixels,h,radius);
      pixels.fillStyle=`rgba(${tint},.08)`;pixels.fill();
      // The wake trails the 34° sector used by the server hit check.
      hazardShape(pixels,{...h,angle:cur+back*.325,spread:.65},radius);
      pixels.fillStyle=`rgba(${tint},.16)`;pixels.fill();
      hazardShape(pixels,{...h,angle:cur,spread:34*Math.PI/180},radius);
      pixels.fillStyle=`rgba(${tint},.36)`;pixels.fill();
      pixels.strokeStyle='rgba(255,222,187,.9)';pixels.lineWidth=3;pixels.stroke();
    });
  }else if(h.style==='fire'&&h.kind==='cone'){
    const fade=Math.min(1,Math.max(0,h.left/700)),pulse=reduced?.5:.5+.5*Math.sin(time/75);
    // Once armed the fire pours out of the mouth (the cone's tip) over 350ms.
    const grow=reduced||h.armIn>0?1:Math.min(1,-h.armIn/350),eased=1-(1-grow)*(1-grow);
    const rad=Math.max(1,h.length*eased),halfSp=h.spread*.5;
    const grad=ctx.createRadialGradient(0,0,rad*.05,0,0,rad);
    grad.addColorStop(0,`rgba(255,240,160,${(.48+.1*pulse)*fade})`);
    grad.addColorStop(.45,`rgba(255,130,45,${(.32+.08*pulse)*fade})`);
    grad.addColorStop(.85,`rgba(220,60,20,${(.16+.05*pulse)*fade})`);
    grad.addColorStop(1,'rgba(180,35,15,0)');
    hazardShape(ctx,{...h,length:rad},radius);ctx.fillStyle=grad;ctx.fill();
    // The flame front animates independently of the active damage boundary.
    hazardShape(ctx,h,radius);
    ctx.strokeStyle=`rgba(255,189,124,${.62+.3*fade})`;ctx.lineWidth=2;ctx.stroke();
    ctx.save();ctx.rotate(h.angle);
    for(let layer=0;layer<3;layer++){
      ctx.beginPath();ctx.moveTo(0,0);
      for(let j=-10;j<=10;j++){
        const angle=j/10*halfSp*(1-layer*.18);
        const flow=reduced?1:.92+.08*Math.sin(time/230+j*1.7-layer*2);
        const reach=rad*(1-layer*.18)*flow;
        ctx.lineTo(Math.cos(angle)*reach,Math.sin(angle)*reach);
      }
      ctx.closePath();ctx.fillStyle=['rgba(238,73,24,.24)','rgba(255,148,45,.3)','rgba(255,229,137,.4)'][layer];
      ctx.globalAlpha=fade;ctx.fill();
    }
    ctx.restore();
    {
      // The same pixel flames as the salamander's fire trail stream out from the mouth.
      const seed=Math.abs(Math.round(h.x*11+h.y*17))%100;
      for(let i=0;i<(reduced?3:8);i++){
        const cyc=reduced?(i+.5)/3:((time/620+seed*.13+i*.17)%1);
        const a=h.angle+((i%5)-2)*halfSp*.38*Math.min(1,.4+cyc);
        const d=rad*(.08+cyc*.82);
        paintProcessedEffect(ctx,'localFlame',Math.cos(a)*d,Math.sin(a)*d-6,18+cyc*18,time+i*70+seed*7,{reduced,alpha:(1-cyc*.7)*.9*fade});
      }
    }
  }else if(h.style==='fire'&&h.kind==='circle'){
    const fade=Math.min(1,Math.max(0,h.left/700)),pulse=reduced?.5:.5+.5*Math.sin(time/75);
    const rad=h.r;
    skillZoneFx.groundDisk(ctx,rad,`rgba(255,125,45,${(.19+.05*pulse)*fade})`,`rgba(255,166,90,${.68*fade})`);
    {
      const seed=Math.abs(Math.round(h.x*11+h.y*17))%100;
      for(let i=0,n=reduced||fireTrailCrowded?2:5;i<n;i++){
        const a=seed+i*1.26;
        const d=rad*(.25+(i%3)*.22);
        paintProcessedEffect(ctx,'localFlame',Math.cos(a)*d,Math.sin(a)*d-8,32,time+i*70,{reduced,alpha:fade*.8});
      }
    }
  }else if(h.blast&&h.kind==='circle'){
    const pulse=reduced?.5:.5+.5*Math.sin(time/55);
    const fill=saintSlam?tint:'255,150,80';
    const edge=saintSlam?'#ffd96b':'#ffd699';
    const inner=saintSlam?'rgba(255,236,170,.7)':'rgba(255,230,180,.7)';
    skillZoneFx.groundDisk(ctx,h.r,`rgba(${fill},${.28+.18*pulse})`,edge);
    circle(ctx,0,0,h.r*(.65+.25*pulse),null,inner,2);
  }else{
    const pulse=reduced?.5:.5+.5*Math.sin(time/100);
    const edge=element||(saintSlam?'255,232,160':h.harmful?'255,204,167':tint);
    paintHazardGround(ctx,h.arrow?{...h,arrow:false}:h,radius,{
      fill:`rgba(${tint},${h.harmful?.22+.08*pulse:.13})`,
      edge:`rgba(${edge},${h.harmful?.86:.58})`,
    });
  }
  return true;
}
const FIRE_TRAIL_FULL_FLAMES=12;
let fireTrailCrowded=false;
const FIRE_CELL=4;
const FIRE_FADE_MS=700;
const FIRE_FRAME_MS=85;
const FIRE_FLICKER_AMP=.28;
// 바깥에서 중심 순서. 변칙 속성으로 바뀐 화염 자국은 그 속성의 색으로 탄다.
const FIRE_TRAIL_TIER_MAX=[.09,.24,.48,.72];
const FIRE_TRAIL_PALETTES={
  fire:['rgba(110,22,12,.52)','rgba(164,34,14,.8)','rgba(232,82,20,.88)','rgba(255,148,32,.93)','rgba(255,238,142,.96)'],
  poison:['rgba(52,22,74,.52)','rgba(86,38,118,.8)','rgba(138,70,178,.88)','rgba(184,118,224,.93)','rgba(238,206,255,.96)'],
  frost:['rgba(24,62,118,.52)','rgba(42,102,178,.8)','rgba(76,160,232,.88)','rgba(142,216,255,.93)','rgba(232,250,255,.96)'],
  rift:['rgba(8,66,72,.52)','rgba(14,108,116,.8)','rgba(20,170,178,.88)','rgba(70,228,232,.93)','rgba(214,255,252,.96)'],
};
// 피해를 주는 냉기 자국(냉기 도롱뇽)은 가장자리를 깎지 않는 화염 자국 쪽에서 그린다.
function isActiveFrostTrail(h,elapsed){
  return h.trail&&h.style==='frost'&&h.kind==='circle'&&(!h.harmful||h.effect==='slow')&&h.armIn<=elapsed;
}
function isActiveFireTrail(h,elapsed){
  return h.trail&&h.harmful&&h.kind==='circle'&&!!FIRE_TRAIL_PALETTES[h.style]&&h.armIn<=elapsed&&!isActiveFrostTrail(h,elapsed);
}
const FROST_CELL=4;
const FROST_TIERS=[
  {max:.33,color:'rgba(224,247,255,.9)'},
  {max:.55,color:'rgba(115,199,242,.75)'},
  {max:9,color:'rgba(71,148,217,.65)'},
];
function frostNoise(gx,gy){
  let n=(Math.imul(gx,374761393)+Math.imul(gy,668265263))|0;
  n=Math.imul(n^(n>>>13),1274126177);
  return ((n^(n>>>16))>>>0)/4294967296;
}
// 월드 픽셀 격자에 중심 1·외곽 0 브러시를 Max로 모은다.
// 칸마다 한 번만 칠하므로 장판이 겹쳐도 투명도가 쌓이지 않고, 이동해도 무늬는 월드에 고정된다.
function stampTrailCircle(mask,h,elapsed,cell,fadeMs){
  const r=h.r,fade=Math.min(1,(h.left-elapsed)/fadeMs);
  const g0x=Math.floor((h.x-r)/cell),g1x=Math.floor((h.x+r)/cell);
  const g0y=Math.floor((h.y-r)/cell),g1y=Math.floor((h.y+r)/cell);
  for(let gy=g0y;gy<=g1y;gy++){
    const dy=(gy+.5)*cell-h.y;
    for(let gx=g0x;gx<=g1x;gx++){
      const dx=(gx+.5)*cell-h.x;
      const v=(1-Math.sqrt(dx*dx+dy*dy)/r)*fade;
      if(v<=0)continue;
      const key=gx*65536+gy;
      if(v>(mask.get(key)||0))mask.set(key,v);
    }
  }
}
// 모은 값에서 노이즈를 빼 임계값으로 자른다.
function drawFrostTrail(ctx,hazards,size,viewX,viewY,elapsed){
  let mask;
  for(const h of hazards){
    if(!isActiveFrostTrail(h,elapsed)||h.showIn>elapsed||h.left<elapsed)continue;
    const x=viewX+h.x,y=viewY+h.y,r=h.r;
    if(x+r<0||x-r>size.width||y+r<0||y-r>size.height)continue;
    if(!mask)mask=new Map();
    stampTrailCircle(mask,h,elapsed,FROST_CELL,700);
  }
  if(!mask)return;
  const paths=FROST_TIERS.map(()=>null);
  mask.forEach((v,key)=>{
    const gy=((key%65536)+65536+32768)%65536-32768,gx=(key-gy)/65536;
    const frost=v-frostNoise(gx,gy)*.35;
    if(frost<.25)return;
    const t=frost<FROST_TIERS[0].max?0:frost<FROST_TIERS[1].max?1:2;
    const path=paths[t]||(paths[t]=new Path2D());
    path.rect(Math.round(viewX+gx*FROST_CELL),Math.round(viewY+gy*FROST_CELL),FROST_CELL,FROST_CELL);
  });
  ctx.save();
  for(let i=0;i<paths.length;i++){
    if(!paths[i])continue;
    ctx.fillStyle=FROST_TIERS[i].color;
    ctx.fill(paths[i]);
  }
  ctx.restore();
}
// 실제 피해 반지름이 보이도록 원 안의 칸을 모두 칠하고, 위로 흐르는 노이즈로 일렁이게 한다.
function drawFireTrail(ctx,hazards,size,viewX,viewY,elapsed,time,reduced){
  let masks;
  for(const h of hazards){
    if(!isActiveFireTrail(h,elapsed)||h.showIn>elapsed||h.left<elapsed)continue;
    const x=viewX+h.x,y=viewY+h.y,r=h.r;
    if(x+r<0||x-r>size.width||y+r<0||y-r-FIRE_CELL*2>size.height)continue;
    if(!masks)masks=new Map();
    let mask=masks.get(h.style);
    if(!mask){mask=new Map();masks.set(h.style,mask);}
    stampTrailCircle(mask,h,elapsed,FIRE_CELL,FIRE_FADE_MS);
  }
  if(!masks)return;
  const step=reduced?0:Math.floor(time/FIRE_FRAME_MS),halfStep=step>>1,T=FIRE_TRAIL_TIER_MAX;
  ctx.save();
  masks.forEach((mask,style)=>{
    const colors=FIRE_TRAIL_PALETTES[style],paths=colors.map(()=>null);
    const paint=(t,x,y)=>(paths[t]||(paths[t]=new Path2D())).rect(x,y,FIRE_CELL,FIRE_CELL);
    mask.forEach((v,key)=>{
      const gy=((key%65536)+65536+32768)%65536-32768,gx=(key-gy)/65536;
      const n1=frostNoise(gx,gy+step),n2=frostNoise(gx+17,gy+halfStep+31);
      const wave=reduced?(n1-.5)*FIRE_FLICKER_AMP*.5:(n1*.65+n2*.35-.5)*FIRE_FLICKER_AMP;
      // 가장자리로 갈수록 일렁임을 줄여 테두리 색을 고르게 유지한다.
      const heat=v+wave*Math.min(1,v*2.2);
      const sx=Math.round(viewX+gx*FIRE_CELL),sy=Math.round(viewY+gy*FIRE_CELL);
      paint(heat<T[0]?0:heat<T[1]?1:heat<T[2]?2:heat<T[3]?3:4,sx,sy);
      // 뜨거운 칸 위로 솟는 불꽃 끝과 불티.
      if(heat<.56)return;
      const lick=frostNoise(gx+53,gy+step*2);
      if(lick>.58)paint(3,sx,sy-FIRE_CELL);
      if(!reduced&&lick>.88)paint(4,sx,sy-FIRE_CELL*2);
    });
    for(let i=0;i<paths.length;i++){
      if(!paths[i])continue;
      ctx.fillStyle=colors[i];
      ctx.fill(paths[i]);
    }
  });
  ctx.restore();
}
function drawHazards(ctx,me,size,time,reduced,source=map.hazards,showBladeHitboxes=false){
  const elapsed=Math.max(0,time-(source.at??time));
  const hazards=source.list||[];
  const viewX=size.width/2-me.pos.x,viewY=size.height/2-me.pos.y;
  drawFrostTrail(ctx,hazards,size,viewX,viewY,elapsed);
  drawFireTrail(ctx,hazards,size,viewX,viewY,elapsed,time,reduced);
  // Many overlapping fire circles draw fewer flames each.
  let fireCircles=0;
  for(let i=0;i<hazards.length;i++){const h=hazards[i];if(h.style==='fire'&&h.kind==='circle'&&h.armIn<=elapsed&&!isActiveFireTrail(h,elapsed))fireCircles++;}
  fireTrailCrowded=fireCircles>FIRE_TRAIL_FULL_FLAMES;
  for(const raw of hazards){
    if(raw.showIn>elapsed||isActiveFrostTrail(raw,elapsed)||isActiveFireTrail(raw,elapsed))continue;
    const h={...raw,art:BOSS_HAZARD_ART[raw.art]||raw.art,armIn:raw.armIn-elapsed,left:raw.left-elapsed};
    if(h.left<0)continue;
    const x=viewX+h.x,y=viewY+h.y;
    const reach=(h.length||0)+(h.r||0)+Math.max(h.from||0,h.to||0)+(h.width||0)+(h.band||0)+60;
    if(x<-reach||x>size.width+reach||y<-reach||y>size.height+reach)continue;
    const element=ELEMENT_TINT[h.vfx],tint=element||(h.art==='rootBog'?'230,95,119':h.rest?'165,215,182':HAZARD_TINT[h.style]||'255,120,80'),warning=h.armIn>0;
    const bladeType=bladeHazardType(h);
    const saintSlam=h.style==='saintSlam';
    const radius=h.kind==='ring'?(warning?h.from:ringRadius(h,-h.armIn,h.left-h.armIn)):0;
    ctx.save();ctx.translate(x,y);
    if(h.fx==='pendulumAxe'){
      if(warning){
        paintPixelEffect(ctx,0,0,reach,pixels=>{
          hazardShape(pixels,h,radius);
          pixels.setLineDash([7,7]);pixels.strokeStyle=element?`rgb(${element})`:'#ffac86';
          pixels.lineWidth=2.5;pixels.stroke();
        });
      }
      paintPixelEffect(ctx,0,0,reach+h.length*.15,pixels=>drawPendulumAxe(pixels,h,time,reduced));
      ctx.restore();continue;
    }
    if(h.kind==='visual'){
      paintPixelEffect(ctx,0,0,reach,pixels=>drawCombatEffect(pixels,h,reduced));
      ctx.restore();continue;
    }
    if(!warning&&h.art==='clockScar'&&h.kind==='ring'){
      paintPixelEffect(ctx,0,0,reach,pixels=>{
        const fade=Math.min(1,h.left/900);
        const glow=element||'255,150,100';
        hazardShape(pixels,h,radius);
        pixels.fillStyle=`rgba(${glow},${.18*fade})`;pixels.fill();
        pixels.strokeStyle=`rgba(${glow},${.75*fade})`;pixels.lineWidth=1.8;pixels.stroke();
        pixels.clip();
        // The sheet follows the 50 px centerline. Geometry supplies the band and both gaps.
        paintProcessedEffect(pixels,'clockScar',0,0,radius*112/50,-h.armIn,
          {reduced,angle:h.gapAngle||0,alpha:fade});
      });
      if(element)drawHazardVariantFx(ctx,h,false,time,reduced,radius);
      ctx.restore();continue;
    }
    if(bladeType){
      drawHazardBlade(ctx,h,bladeType,time,reduced,showBladeHitboxes);
      if(!warning||bladeType==='clockhand'){ctx.restore();continue;}
    }
    if(!warning&&h.art==='chain'&&h.kind==='line'){
      paintPixelEffect(ctx,0,0,reach,pixels=>drawGateChain(pixels,h,time,reduced));
      if(element)drawHazardVariantFx(ctx,h,warning,time,reduced,radius);
      ctx.restore();continue;
    }
    const sharedWindEdge=!warning&&h.fx==='stormWindCurrent'&&source.list.some(other=>
      other.kind==='ring'&&other.style==='wind'&&other.x===raw.x&&other.y===raw.y&&other.from===other.to&&
      other.armIn<=elapsed&&other.left>=elapsed&&Math.abs(other.from+other.band/2-h.r)<=1);
    if(!warning&&(h.fx||h.art)&&paintPixelEffect(ctx,0,0,reach,pixels=>
      drawBossHazardEffect(pixels,h,tint,reduced,sharedWindEdge)||(h.art&&drawHazardArt(pixels,h,reduced)))){
      if(element)drawHazardVariantFx(ctx,h,warning,time,reduced,radius);
      ctx.restore();continue;
    }
    const area=(target)=>drawHazardArea(target,h,{warning,radius,tint,element,saintSlam,time,reduced});
    const sourceDistance=h.bomb&&Number.isFinite(h.fromX)&&Number.isFinite(h.fromY)?Math.hypot(h.fromX-h.x,h.fromY-h.y):0;
    const areaReach=h.bomb?Math.max(reach,sourceDistance+120):reach;
    const areaDrawn=paintPixelEffect(ctx,0,0,areaReach,area);
    if(areaDrawn===false){ctx.restore();continue;}
    if(warning&&h.flask){
      const progress=Math.max(0,1-h.armIn/Math.max(1,h.total||h.armIn));
      paintPixelEffect(ctx,0,0,reach,pixels=>drawPoisonFlask(pixels,progress,reduced));
    }
    if(warning&&h.order){
      ctx.fillStyle='#ffecd4';ctx.font='700 20px sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';
      ctx.fillText(String(h.order),0,0);
    }
    if(warning&&h.rest){
      ctx.fillStyle='#a8d1b4';ctx.font='700 26px sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';
      ctx.fillText('𝄽',Math.cos(h.angle)*h.length*.5,Math.sin(h.angle)*h.length*.5);
    }
    if(!warning&&saintSlam)paintPixelEffect(ctx,0,0,reach,pixels=>drawSaintSlamArt(pixels,h,radius,reduced));
    if(h.art&&(!warning||(h.kind==='ring'&&h.from>h.to))){
      paintPixelEffect(ctx,0,0,reach,pixels=>drawHazardAccents(pixels,h,radius,reduced));
    }
    // Echo afterimage: show a ghostly copy of the player + sword at the recorded spot.
    if(h.style==='echo'&&h.kind==='line'&&Number.isFinite(h.fromX)&&Number.isFinite(h.fromY)){
      const gx=h.fromX-h.x,gy=h.fromY-h.y;
      const total=Math.max(1,h.total||1000),k=warning?Math.max(0,Math.min(1,1-h.armIn/total)):1;
      ctx.save();
      ctx.translate(gx,gy);
      ctx.globalAlpha=warning?.35+.4*k:.9;
      ctx.filter='sepia(.7) saturate(2) hue-rotate(10deg) brightness(1.3)';
      sprite(ctx,'knight',-22,-28,44,56);
      ctx.rotate(h.angle+Math.PI/2);
      sprite(ctx,'sabre',-16,-95-(warning?0:35),32,96);
      ctx.restore();
    }
    // Direction cues for movement fields.
    if(((h.effect==='wind'&&h.art!=='galeWind')||(h.effect==='pull'&&!warning))&&!reduced){
      ctx.strokeStyle=`rgba(${tint},.75)`;ctx.lineWidth=2;
      for(let i=0;i<4;i++){
        const f=(time/600+i/4)%1;ctx.save();
        if(h.effect==='wind'){ctx.rotate(h.angle);const u=f*h.length,v=(i-1.5)*h.width/5;ctx.beginPath();ctx.moveTo(u-10,v-6);ctx.lineTo(u,v);ctx.lineTo(u-10,v+6);ctx.stroke();}
        else{const d=(1-f)*h.length;ctx.rotate(h.angle+(i-1.5)*h.spread/4);ctx.beginPath();ctx.moveTo(d+10,-6);ctx.lineTo(d,0);ctx.lineTo(d+10,6);ctx.stroke();}
        ctx.restore();
      }
    }
    if(element&&!(h.vfx==='toxic'&&h.style==='poison'&&h.kind==='circle'&&!warning))drawHazardVariantFx(ctx,h,warning,time,reduced,radius);
    ctx.restore();
  }
}
function drawHazardVariantFx(ctx,h,warning,time,reduced,radius){
  const reach=Math.max(h.length||0,h.r||0,radius||0)+Math.max(h.width||0,30);
  paintPixelEffect(ctx,0,0,reach,pixels=>{
    if(h.kind==='ring'){hazardShape(pixels,h,radius);pixels.clip();}
    paintHazardVariantFx(pixels,h,warning,time,reduced,radius);
  });
}
function paintHazardVariantFx(ctx,h,warning,time,reduced,radius){
  const seed=Math.abs(Math.round(h.x*7+h.y*13))%97,n=reduced?2:h.kind==='circle'?4:5;
  for(let i=0;i<n;i++){
    const t=(i+.5)/n,jitter=Math.sin(seed+i*2.7);
    let x=0,y=0;
    if(h.kind==='line'){x=Math.cos(h.angle)*h.length*t-Math.sin(h.angle)*jitter*(h.width||20)*.3;y=Math.sin(h.angle)*h.length*t+Math.cos(h.angle)*jitter*(h.width||20)*.3;}
    else if(h.kind==='cone'){const a=h.angle+jitter*(h.spread||0)*.4,d=h.length*(.3+.6*t);x=Math.cos(a)*d;y=Math.sin(a)*d;}
    else if(h.kind==='ring'){const a=seed+i*TAU/n;x=Math.cos(a)*radius;y=Math.sin(a)*radius;}
    else{const a=seed+i*2.4,d=(h.r||30)*(.2+.55*t);x=Math.cos(a)*d;y=Math.sin(a)*d;}
    const age=reduced?.35:(time/650+i/n+seed*.013)%1;
    ctx.globalAlpha=(warning?.75:1)*(1-age*.65);
    if(h.vfx==='toxic'){
      drawPoisonBubble(ctx,x,y-age*12,3.5+age*3,i%2);
    }else if(h.vfx==='fire'){
      paintProcessedEffect(ctx,'localFlame',x,y-6,22,time+i*80+seed*31,{reduced,alpha:.8});
    }else if(h.vfx==='frost'){
      variantShard(ctx,x,y-age*9,2,4,'#78bcebc9','#ecffff');
    }else if(h.vfx==='rift'){
      ctx.strokeStyle=i%2?'#ff78f0':'#08e8f0';ctx.lineWidth=1.5;
      ctx.beginPath();ctx.moveTo(x-5,y+3);ctx.lineTo(x,y-4);ctx.lineTo(x+2,y);ctx.lineTo(x+6,y-5);ctx.stroke();
    }
  }
}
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
  charger:[72,106],lancer:[40,132],sickler:[38,72],flea:[32,44],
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
  sabreBlade:[36,50],marshalGate:[84,96],rubbleWall:[72,80],
};
// clockhand art is 48x64 and its body (hand excluded) spans rows 3-39, centred on row 21 instead of 32.
// Dropping the sprite by 11/32 of its half height puts the body centre on the hitbox centre; the body is centred in x.
const CLOCKHAND_BODY_DROP=11/32;
function enemySpriteExtent(art,r){
  const size=SPRITE_SIZE[art];
  return size?r*size[1]/size[0]:r*(SPRITE_SCALE[art]||1);
}
const FACED=new Set(['shellback','lancer','crab','centipede','segment','cannon','railCrawler']);
// Sprites not drawn head-up: the screen angle their head points to in the source image.
// These bodies are drawn from the front or side, with a fixed vertical axis.
const UPRIGHT_ENEMIES=new Set([
  'sickler','shroom','lantern','chick','bell','banner','bannerFlag','mender','magnet','seeder',
  'skeleton','sculptor','herald','balloon','balloonPart','snail','masker','decoy',
  'warden','gatekeeper','duelist','alchemist','pendulum','clockhand','clockJudge','bellows',
  'valveKnight','scrapCaptain','knotstump','rootlet','bladedancer','smith','scrapper','gardener','bogroot','sapling',
  'sabreSentinel','slagWarden','ventKeeper','rootBinder','sporeShepherd','gateMarshal','echoDrummer',
  'bomber','windCaller','mortarHermit','rubbleGuard','plateStriker','forgeTurret','swordsaint','maestro','rootcrown',
  'sabreBlade','marshalGate','rubbleWall',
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
  const blade=shotBladePose(shot,(shot.spinAngle||0)+spinElapsed/80);
  const direction=(blade?.heading??Math.atan2(shot.vy||0,shot.vx||0))+Math.PI/2;
  const reach=Math.max((shot.r||8)*5,shot.kind==='spear'?85*(shot.sizeScale||1):0,(blade?.length||0)*1.4)+12;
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
    const spinning=shot.kind==='wheel'||shot.kind==='slag'||shot.kind==='scrapShard';
    if(shot.kind!=='note')ctx.rotate(spinning ? (reduced?direction:direction+time/80) : direction);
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
      if(blade.type==='swordsaint'){
        const width=blade.length*1.4;
        paintProcessedEffect(ctx,'saintWaveTrail',0,width*.42,width,time-(shot.firstSeenAt??time),
          {angle:-Math.PI/2,height:width*24/40,reduced,alpha:.9});
      }
      withProjectilePalette(ctx,palette,()=>paintEnemyWeapon(ctx,blade.type,blade.width,blade.length,blade.radius));
    }
    else {
      const half=r+(shot.kind==='feather'||shot.kind==='glass'?3:1);
      const frame=animated?effectFrame(spec,time-(shot.firstSeenAt??0),{reduced}):0;
      const frames=animated?spec.frames:1;
      withProjectilePalette(ctx,palette,()=>sprite(ctx,art,-half,-half,half*2,half*2,frame,frames));
      // A returned shot takes on its owner's colour.
      if(mine&&tint){ctx.globalAlpha*=.6;spriteSilhouette(ctx,art,-half,-half,half*2,half*2,tint,frame,frames);}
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

function bossEncounterId(e){
  return e.type==='gatekeeper'&&e.pairId?[e.id,e.pairId].sort().join(':'):e.id;
}

function drawBossIntro(ctx,size,time,reduced){
  if(!bossIntro)return;
  const age=time-bossIntro.at;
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
  ctx.fillText(bossIntro.name,size.width/2,y+50,w-24);
  ctx.restore();
}

const finePointer = typeof window !== 'undefined' && window.matchMedia?.('(pointer: fine)');

function drawGoldenPointers(ctx,size,me,zoom,time,reduced,pointerScale){
  const cx=size.width/2,cy=size.height/2,pad=pointerScale>1?28*pointerScale:26;
  for(let i=0;i<renderEnemies.length;i++){
    const e=renderEnemies[i];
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

// 계약 '강철 갑옷'의 남은 갑옷: 체력바 곁의 강철색 픽셀 띠.
function drawPlateBar(ctx,x,y,w,h,plate,max){
  const frac=Math.max(0,Math.min(1,plate/max));
  ctx.fillStyle='#071018';ctx.fillRect(x,y,w,h);
  ctx.fillStyle='#b9c6d3';ctx.fillRect(x,y,Math.round(w*frac),h);
  ctx.fillStyle='#e8f0f7';ctx.fillRect(x,y,Math.round(w*frac),1);
}
function bossBar(ctx,size,me,zoom,time,reduced,pointerScale){
  const statusTime=map.enemyMotion.stampAt(time)??map.serverNow();
  const boss=renderEnemies.find(e=>e.tier==='boss'&&e.hp>0&&!(e.spawnUntil>statusTime));
  if(!boss)return;
  // 문지기 한 쌍과 1+1 쌍둥이 보스는 체력바 하나를 함께 쓴다.
  const paired=!!boss.pairId;
  const group=renderEnemies.filter(e=>e.hp>0&&(e.id===boss.id||(paired&&e.id===boss.pairId)));
  const health=group.reduce((n,e)=>n+e.hp,0),maximum=boss.hpmax*(paired?2:1);
  const plate=group.reduce((n,e)=>n+(e.plate||0),0),plateMax=group.reduce((n,e)=>n+(e.platemax||0),0)*(paired&&group.length<2?2:1);
  let w=Math.min(520,size.width-48),x=(size.width-w)/2;const y=(size.width<640||size.height<520)?74:86;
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
  if(bossVuln)drawVulnerableBar(ctx,x,y,w,8,time,reduced);
  if(plate>0&&plateMax)drawPlateBar(ctx,x,y+9,w,3,plate,plateMax);
  if(isVariant)drawVariantHealthMark(ctx,x-6,y+4,group.find(hasEnemyVariant));
  ctx.font='600 13px system-ui, sans-serif';ctx.textAlign='center';ctx.fillStyle='#f3e2c8';ctx.shadowColor='#050b10';ctx.shadowBlur=4;
  ctx.fillText(ENEMY_NAMES[boss.type]||boss.type,x+w/2-(isVariant?11:0),y-8);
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
function enemySheetPose(e,art,time,reduced,statusTime){
  let selected=enemyMotionSheet(e,art,statusTime);
  if(art==='rootcrown'&&e.armor>1)selected='rootcrownExposed';
  if(e.phase==='active'&&(art==='pendulum'||art==='clockhand'))selected=`${art}Attack`;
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
  return {key,frame:Math.max(0,Math.min(spec.frames-1,frame)),frames:spec.frames};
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
function drawEnemyMarks(ctx,e,x,y,time,reduced,statusTime){
  const marks=[];
  if(e.sealLeft>0)marks.push(['bloodSealAnimation',32,e.sealAt!=null?statusTime-e.sealAt:210,'bloodSeal']);
  if(e.execMarkUntil>statusTime)marks.push(['executionerEyeMark',27,time]);
  if(e.electrifiedUntil>statusTime)marks.push(['electrifiedMark',24,time]);
  if(e.magnetizedLeft>0)marks.push(['magnetMark',25,time]);
  if(e.guardBrokenLeft>0||e.bossStaggerLeft>0)marks.push(['staggerMark',28,e.staggerAge||0]);
  if(e.infightingLeft>0)marks.push(['infightingMark',25,time]);
  if(e.commandMarked)marks.push(['summonerCommandMark',26,0]);
  if(e.pinLeft>0)marks.push(['stakePinMark',26,time,'stakePinFallback']);
  const dashMark=e.dashMarkUntil>statusTime;
  if(marks.length||dashMark){
    paintPixelEffect(ctx,x,y-e.r-15,Math.max(35,marks.length*12+16),pixels=>{
      paintEnemyMarks(pixels,marks,dashMark,time,reduced);
    });
  }
  return marks.length>0||dashMark;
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
function drawSaintSwordEffect(ctx,e,blade,age,reduced,primary){
  if(!Number.isFinite(age)||age<0)return;
  const opts={reduced};
  ctx.save();ctx.rotate(blade.heading+Math.PI/2);
  if(e.phase==='reverseStrike'&&age<effectArt.saintReverse.duration){
    paintProcessedEffect(ctx,'saintReverse',0,-blade.radius-blade.length*.35,blade.length*1.6,age,opts);
  }else if(primary&&e.phase==='recover'&&age<effectArt.saintThrust.duration){
    const tip=blade.radius+blade.length/2;
    paintProcessedEffect(ctx,'saintThrust',0,-tip*.55,tip,age,{...opts,angle:-Math.PI/2,height:tip/4});
  }
  ctx.restore();
}
// Matches THEME_TUNING.lancer.heldLength in backend bestiary.js (the held spear's hit segment).
const LANCER_HELD_REACH=123;
const LANCER_SPEAR_DRAW_MS=400;
let lastEnemyList=[];
// 막간 환영: a faint thread from each phantom to the real maestro shows the three are one body.
function drawPhantomLink(ctx,e,me,size,time,reduced){
  const owner=(lastEnemyList||[]).find(o=>o.type==='maestro'&&!o.maestroPhantom);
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
  for(let i=0;i<renderEnemies.length;i++){
    const o=renderEnemies[i];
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
// True while draw() paints the revive spotlight snapshot: enemies skip their attack warnings.
let hideEnemyWarnings=false;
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
function drawEnemyBody(ctx, raw, me, size, time, reduced, debuffNow=Date.now(), hero=null, showBladeHitboxes=false) {
  const e = enemyPose(raw, time);
  const chargeTint=e.type==='spitter'?spitterTint(e,time,reduced):0;
  const x = size.width/2 + e.x - me.pos.x, y = size.height/2 + e.y - me.pos.y;
  const offscreen=x<-400||x>size.width+400||y<-400||y>size.height+400;
  const art=enemyArtKey(e);
  if(e.spawnUntil>debuffNow){
    if(offscreen)return;
    enemySprites();
    if(!sprites[art]){const sp=createEnemySprite(art);if(sp)sprites[art]=sp;}
    const {key,frame,frames}=enemySheetPose(e,art,e.spawnAt,true,e.spawnAt)||{key:sprites[art]?art:'enemy'};
    const spinner=e.type==='spinner';
    const height=spinner?e.r*2+12:enemySpriteExtent(art,e.r)*2;
    const width=spinner?height*.8125:height;
    const bodyX=-width/2-(key==='duelist'?width*.11:0);
    ctx.save();ctx.translate(x,y);
    if(!spinner&&!UPRIGHT_ENEMIES.has(e.type)&&e.type!=='flea'&&e.type!=='egg'&&e.type!=='resobell'){
      const facing=e.variant==='shield'||e.secondVariant==='shield'?e.shieldAngle??e.facing:e.facing;
      ctx.rotate((facing??-Math.PI/2)+(e.type==='cannon'?Math.PI/5:Math.PI/2));
    }
    ctx.filter=VARIANT_FILTER[e.variant]||'none';
    drawSummoningSprite(ctx,e,debuffNow,reduced,key,bodyX,-height/2,width,height,frame,frames);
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
  if(e.goldAim&&!hideEnemyWarnings){
    paintPixelEffect(ctx,x,y,e.r+175,pixels=>{
      pixels.rotate(Math.atan2(e.goldAim.y-e.y,e.goldAim.x-e.x));
      pixels.strokeStyle='#ff8675';pixels.lineWidth=2.5;pixels.setLineDash([7,7]);
      pixels.beginPath();pixels.moveTo(e.r+7,0);pixels.lineTo(e.r+170,0);pixels.stroke();
    });
  }
  if (e.type === 'spinner'&&!e.snowmanLeft) {
    const [sw_r,sw_w,sw_h]=e.spinBlade||SPINNER_BLADE;
    actor(ctx, {id:e.id,pos:{x:e.x,y:e.y},r:e.r,hp:e.hp,hpmax:e.hpmax,variant:e.variant,big:e.big,tamed:e.tamed,fixedFacing:true,speed:{x:e.vx,y:e.vy},sw_angle:e.angle,sw_r,sw_w,sw_h}, false, x, y, time, reduced,{debuffs,debuffNow,vulnerable,hasMark,enemyId:e.id,enemyBody:bodyPose,bladePaint:e.tamed?undefined:variantWeaponPainter('spinner',e.variant)||paintSpinnerSword,bladePaintCurrent:e.tamed?undefined:variantWeaponPainter('spinner',e.variant,variantSeed(e),time,reduced),isVariant,variantEnemy:isVariant?e:null});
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
  if((e.type==='knot'||e.type==='rootlet')&&e.parentId){
    const p=renderEnemyById.get(e.parentId);
    if(p){
      const px=size.width/2+p.x-me.pos.x,py=size.height/2+p.y-me.pos.y;
      const mx=(x+px)/2-(py-y)*.12,my=(y+py)/2+(px-x)*.12;
      ctx.save();ctx.lineCap='round';
      ctx.strokeStyle='#3e5235cc';ctx.lineWidth=5;
      ctx.beginPath();ctx.moveTo(px,py);ctx.quadraticCurveTo(mx,my,x,y);ctx.stroke();
      ctx.strokeStyle='#88b848aa';ctx.lineWidth=2;
      ctx.beginPath();ctx.moveTo(px,py);ctx.quadraticCurveTo(mx,my,x,y);ctx.stroke();
      if(e.type==='knot'&&!reduced&&p.hp<p.hpmax){
        ctx.fillStyle='#d8f2a0';
        for(let i=0;i<3;i++){
          const t=1-((time/900+i/3)%1),u=1-t;
          ctx.beginPath();ctx.arc(u*u*x+2*u*t*mx+t*t*px,u*u*y+2*u*t*my+t*t*py,3,0,Math.PI*2);ctx.fill();
        }
      }
      ctx.restore();
    }
  }
  if(e.type==='shroom'&&e.tpProgress!=null&&e.tpProgress<1&&Number.isFinite(e.tpFromX)&&Number.isFinite(e.tpFromY)){
    const tp=e.tpProgress;
    const ox=size.width/2+e.tpFromX-me.pos.x,oy=size.height/2+e.tpFromY-me.pos.y;
    paintProcessedEffect(ctx,'shroomMist',ox,oy,e.r*2.8,tp*320,{left:(1-tp)*320,reduced});
    paintProcessedEffect(ctx,'shroomMist',x,y,e.r*2.8,tp*320,{left:(1-tp)*320,reduced});
    // Mark the arrival spot while the shroom is still gone.
    if(tp<SHROOM_HIDE&&!hideEnemyWarnings){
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
  const secondVariant=e.secondVariant?{...e,variant:e.secondVariant}:null;
  if(secondVariant)drawVariantBack(ctx,secondVariant,time,reduced);
  const variantFrame=isVariant?drawVariantBack(ctx,e,time,reduced):null;
  const element=ELEMENT_TINT[e.variant];
  const lane=chargeTelegraph(e);
  // Windup only: red arrow to the endpoint. The charge itself draws no lane (the arrow already showed it).
  if(lane && lane.length>.5 && e.phase==='windup'&&!hideEnemyWarnings){
    paintPixelEffect(ctx,0,0,lane.length+e.r*2,pixels=>{
      pixels.rotate(lane.angle);
      arrowPath(pixels,lane.length+e.r,e.r*1.8);
      pixels.fillStyle=`rgba(${element||'255,95,78'},.18)`;pixels.fill();
      pixels.setLineDash([8,7]);pixels.lineDashOffset=reduced?0:-time/40;
      pixels.strokeStyle=WEAPON_VARIANT_GLOW[e.variant]||'#ff9b87';pixels.lineWidth=2.5;pixels.stroke();
    });
  }
  if(e.type==='bomber'&&e.phase==='fuse'&&!hideEnemyWarnings){
    // Blast radius indicator pulses until detonation.
    const pulse=reduced?.5:.5+.5*Math.sin(time/60);
    const radius=e.blastRadius??BOMB_RADIUS;
    paintPixelEffect(ctx,0,0,radius+4,pixels=>{
      pixels.setLineDash([8,7]);pixels.lineDashOffset=reduced?0:-time/40;
      circle(pixels,0,0,radius,`rgba(${element||'240,110,70'},${.08+.08*pulse})`,`rgba(${element||'255,150,110'},.65)`,2.5);
    });
  }
  if(e.type==='spitter'&&e.phase==='aim'&&!hideEnemyWarnings){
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
    trailed(ctx,e.id,e.angle,blade.radius,blade.width,blade.length,time,reduced,{length:140,alpha:.25},swordGhost,swordCurrent);
    const age=debuffNow-e.saintAttackAt;
    drawSaintSwordEffect(ctx,e,blade,age,reduced,true);
    if(showBladeHitboxes&&!e.sword.harmless)drawOrbitBladeBounds(ctx,blade,0,0);
    if(e.sword.dual){
      const back=orbitalBladePose(e.type,e,e.sword,Math.PI);
      trailed(ctx,`${e.id}:2`,e.angle+Math.PI,back.radius,back.width,back.length,time,reduced,{length:140,alpha:.25},swordGhost,swordCurrent);
      drawSaintSwordEffect(ctx,e,back,age,reduced,false);
      if(showBladeHitboxes&&!e.sword.harmless)drawOrbitBladeBounds(ctx,back,0,0);
    }
  }
  if(e.type==='gatekeeper'&&e.guarding){
    const g=ctx.createRadialGradient(0,0,e.r*.45,0,0,e.r+12);
    g.addColorStop(0,'rgba(120,195,255,.04)');g.addColorStop(.75,'rgba(130,200,255,.28)');g.addColorStop(1,'rgba(130,200,255,0)');
    circle(ctx,0,0,e.r+12,g);
  }
  // The spear stays in hand through the windup (pulled back) until the throw.
  const spearDraw=e.type!=='lancer'?0:(!e.unarmed||e.phase==='windup')?1:!reduced&&e.phase==='recover'&&Number.isFinite(e.spearReadyAt)
    ?Math.max(0,Math.min(1,1-(e.spearReadyAt-debuffNow)/LANCER_SPEAR_DRAW_MS)):0;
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
    circle(ctx,0,0,e.r+8,'rgba(140,210,245,.18)','#9ee2ff44',3.5);
    const total=Math.max(1,e.shieldTotal||2200),left=Math.max(0,Math.min(total,e.shieldLeft??total)),frac=left/total;
    ctx.save();ctx.strokeStyle='#9ee2ff';ctx.lineWidth=3.5;ctx.lineCap='round';
    ctx.beginPath();ctx.arc(0,0,e.r+8,-Math.PI/2,-Math.PI/2+TAU*frac);ctx.stroke();ctx.restore();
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
      const still=!enemySheetArt[art]||enemySheetArt[art].frames<2;
      const walk=Math.min(1,Math.max(0,(Math.hypot(e.vx||0,e.vy||0)-(still?4:12))/(still?30:48)));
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
      // The judge's lowered sword pulls its art down and right; shift it so the torso sits on the hitbox centre.
      const judge=art==='clockJudge';
      const bodyX=-drawn-(key==='duelist'?drawn*.22:0)+(judge?drawn*.0875:0),bodyY=-drawn+(judge?drawn*.156:0)+(art==='clockhand'?CLOCKHAND_BODY_DROP*drawn:0);
      if(burning)neonBody(ctx,key,'burn',bodyX,bodyY,drawn*2,drawn*2,time,reduced,frame,frames);
      if(e.variant==='swift')drawSwiftGhosts(ctx,e,key,bodyX,bodyY,drawn*2,drawn*2,frame,frames,reduced,variantFrame);
      if(e.variant==='split')drawSplitHalves(ctx,e,key,bodyX,bodyY,drawn*2,drawn*2,frame,frames,time,reduced);
      sprite(ctx,key,bodyX,bodyY,drawn*2,drawn*2,frame,frames);
      if(e.maskSwap>0){
        ctx.save();
        ctx.filter='none';
        ctx.globalAlpha*=e.maskSwap*.65;
        const shift=reduced?0:drawn*.24*e.maskSwap;
        spriteSilhouette(ctx,key,bodyX+shift,bodyY,drawn*2,drawn*2,'#c394eb',frame,frames);
        ctx.restore();
      }
      if(e.variant==='split')drawSplitSeam(ctx,e,key,bodyX,bodyY,drawn*2,drawn*2,frame,frames,time,reduced);
    }
    if((e.type==='leech'||e.type==='chick')&&(e.lunging||e.phase==='lunge')){
      ctx.save();ctx.globalAlpha*=.48;
      spriteSilhouette(ctx,bodyPose?.key||(sprites[art]?art:'leech'),-drawn,-drawn,drawn*2,drawn*2,'#9ee6ff',bodyPose?.frame,bodyPose?.frames);
      ctx.restore();
    }
    if(e.type==='sickler'&&!e.unarmed){
      const hand=SICKLER_HANDS[bodyPose?.frame||0]||SICKLER_HANDS[0],size=drawn*1.05;
      const sx=-drawn*(6/7)+drawn*(12/7)*hand[0]-size*.72,sy=-drawn+drawn*2*hand[1]-size*.86;
      withWeaponVariant(ctx,e.variant,()=>sprite(ctx,'enemy-weapon:sickler',sx,sy,size,size),!reduced);
      drawWeaponVariantFx(ctx,e.variant,sx+size/2,sy+size*.1,sy+size*.9,size*.3,time,reduced,variantSeed(e));
    }
  }
  if(e.variant==='rift'){
    ctx.filter='none';ctx.globalAlpha=1;
    drawVariantFront(ctx,e,drawn,time,reduced);
  }
  ctx.restore();ctx.globalAlpha=1;
  if(e.variant&&e.variant!=='rift')drawVariantFront(ctx,e,drawn,time,reduced);
  if(secondVariant)drawVariantFront(ctx,secondVariant,drawn,time,reduced);
  drawDecoyMiss(ctx,e.r,decoyMissFade,reduced);
  drawMaskSwapImpact(ctx,e,reduced);
  drawSplitProtection(ctx,e,reduced);
  drawEnemyMotionFx(ctx,e.id,x-e.x,y-e.y,debuffNow,'air');
  if(e.superconductContactLeft>0){
    const duration=effectArt.elementalReaction.duration;
    paintProcessedEffect(ctx,'elementalReaction',0,0,e.r*2.5,duration-e.superconductContactLeft,{group:2,reduced});
  }
  drawPixelDebuffs(ctx,debuffs,debuffNow,time,reduced,{
    top:hasMark?Math.min(-drawn-10,-e.r-34):-drawn-10,feet:Math.min(e.r+6,drawn*.75+5),side:Math.max(16,Math.min(drawn*.82+8,58)),
    vulnerable,enemyId:e.id,burnRadius:drawn*.82,
  });
  if(e.type!=='segment'&&e.type!=='balloonPart'&&e.type!=='drum'&&!e.maestroPhantom&&!e.fakeBell&&e.tier!=='boss'){
    const w=e.tier==='elite'?72:48;
    const hpOwner=e.maskRole==='decoy'?renderEnemies.find(o=>o.id===e.maskLinkId)||e:e;
    // The clockhand's hanging hand is not part of its body, so its bar sits under the body like a plain enemy's.
    const barY=(SPRITE_SIZE[art]&&art!=='clockhand')||e.type==='banner'?Math.max(e.r+12,drawn+4):e.r+12;
    const bx=isVariant?11-w/2:-w/2;
    if(!hideHealthBars){ctx.fillStyle = '#071018'; ctx.fillRect(bx,barY,w,5);}
    drawHealthFill(ctx,e.id,bx,barY,w,5,hpOwner.hp,hpOwner.hpmax,e.tamed?PLAYER_HEALTH_COLOR:isVariant?variantHealthColor(e):HEALTH_COLOR,time,reduced,debuffs?.dotDamage);
    if(vulnerable||debuffs?.vulnerable>debuffNow)drawVulnerableBar(ctx,bx,barY,w,5,time,reduced);
    if(e.plate>0&&e.platemax)drawPlateBar(ctx,bx,barY-4,w,3,e.plate,e.platemax);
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
      progress:Math.min(1,elapsed/BLADE_CONTACT_FLASH_MS),reduced});
  }
  if(!drawShards){ctx.restore();return;}
  const spread=reduced?.45:1-(1-age)**2;
  const count=hurt?(reduced?2:4):reduced||fx.type==='shield'?3:5;
  if(!fx.hitFragmentColors){
    const facing=hurt&&player?(knightFacing.get(player.skills||player)||'down'):'down';
    const pose=hurt&&(knightHurtPose(facing,0,reduced)||knightPose(facing,fx.born,false));
    if(pose)pose.key=knightBodyKey(pose.key,activeSkinId);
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
  for(const fx of effects){
    const elapsed=Math.max(0,time-fx.born);
    if(elapsed>=BLADE_CONTACT_MS)continue;
    if(fx.type==='hurt'||(fx.bladeContact&&(fx.type==='targetHit'||fx.type==='shield'||((fx.type==='impact'||fx.type==='kill')&&fx.damage>0)))){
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
  const crackFrame=Math.floor(crackProgress*lastCrackFrame);
  const radius=fx.r||260;
  const {body,edge,spark,smoke}=palette;
  const layer=(column,r,color,opacity)=>{
    ctx.globalAlpha=fade*opacity;
    spriteSilhouette(ctx,'groundSlam',x-r,y-r,r*2,r*2,color,column,frames);
  };
  ctx.save();
  layer(0,radius,body,smoke ? .22 : .12);
  layer(1,radius,smoke?body:edge,smoke ? .95 : .55);
  layer(2+crackFrame,radius,body,reduced?.55:1);
  if(!reduced){
    const drift=elapsed/GROUND_SLAM_MS;
    for(let i=0;i<9;i++){
      const angle=fx.seed+i*2.4;
      const travel=radius*(.14+(i%4)*.12)*Math.sqrt(drift);
      ctx.globalAlpha=fade*(.62+i%3*.12);
      ctx.fillStyle=i%3===0?spark:smoke?body:edge;
      const px=x+Math.cos(angle)*travel,py=y+Math.sin(angle)*travel-drift*16;
      ctx.fillRect(px,py,i%3===0?2:4,2);
    }
  }
  ctx.restore();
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
};
function feedback(ctx,camera,width,height,time,reduced,slamPalette){
  effects=effects.filter(fx=>time-fx.born<(fx.type==='levelUp'?LEVEL_UP_DURATION:1000));
  if(effects.length)paintPixelEffect(ctx,0,0,Math.max(width,height),pixels=>drawFeedback(pixels,camera,width,height,time,reduced,slamPalette));
}
function drawMonsterBlast(ctx,fx,x,y,elapsed,reduced){
  const dedicated=fx.art==='balloonBomb'&&sprites.balloonBomb?.naturalWidth>0;
  const key=dedicated?'balloonBomb':'bombExplosion',spec=effectArt[key];
  const r=fx.r||115;
  const impact=dedicated?1:HAZARD_IMPACT_START.bombExplosion;
  const duration=spec.duration*(spec.frames-impact)/spec.frames;
  if(elapsed>=duration)return;
  const frame=impact+(reduced?0:Math.floor(elapsed/spec.duration*spec.frames));
  const alpha=Math.max(0,1-elapsed/duration);
  // Start with the impact frame so the burst reads at the moment the damage starts.
  const size=r*(dedicated?2.24:3.55);
  ctx.save();
  ctx.globalAlpha*=alpha;
  if(!dedicated&&elapsed<100){
    const glow=ctx.createRadialGradient(x,y,r*.25,x,y,r);
    glow.addColorStop(0,`rgba(255,172,94,${.4*(1-elapsed/100)})`);
    glow.addColorStop(.84,`rgba(255,112,68,${.18*(1-elapsed/100)})`);
    glow.addColorStop(1,'rgba(255,112,68,0)');
    circle(ctx,x,y,r,glow);
  }
  withWeaponVariant(ctx,fx.kind,()=>paintProcessedEffect(ctx,key,x,y,size,elapsed,{frame,reduced}),false);
  if(fx.kind==='toxic'&&!reduced){
    ctx.translate(x,y);drawPoisonFlaskBurst(ctx,1-alpha,r);
  }
  ctx.restore();
}
function drawFeedback(ctx,camera,width,height,time,reduced,slamPalette){
  effects.forEach(fx=>{
    const elapsed=Math.max(0,time-fx.born),t=elapsed/1000;
    const x=width/2+fx.x-camera.x,y=height/2+fx.y-camera.y;
    const color=fx.type==='hurt'?'#ff9b87':fx.type==='shield'?'#b0d3fc':fx.type==='level'?'#c4eca6':'#ffe4a4';
    ctx.save();ctx.globalAlpha=Math.max(0,1-t);
    if(fx.type==='shieldBreak'){ctx.globalAlpha=1;drawShieldShatter(ctx,x,y,(fx.r||25)+13,elapsed,fx.born,reduced);}
    const critTransfer=fx.type==='lightning'&&(fx.aug==='critChain'||fx.aug==='overkill');
    const smite=fx.aug==='eraOfSmite'?['art503',78,220]:['smiteImpact',60,200];
    const lightning=fx.aug==='thunderLedger'?['thunderLedgerStrike',94,230,-38]:fx.aug==='slotMachine'?['art491',84,200]:fx.aug==='eraOfSmite'?['art503',56,220]:['smiteImpact',44,200];
    if(fx.type==='bomb')drawMonsterBlast(ctx,fx,x,y,elapsed,reduced);
    const fxArt={smite,lightning:critTransfer?null:lightning,
      critical:['criticalHit',60,200],crit:['bombExplosion',240,380],burn:['localFlame',36,300],blink:['blinkRift',72,360],
      highRollerJackpot:['art494',100,650]};
    const art=fxArt[fx.type];
    if(art&&elapsed<art[2]){
      paintProcessedEffect(ctx,art[0],x,y+(art[3]||0),art[1],elapsed,{left:art[2]-elapsed,reduced});
    }
    if(fx.type==='aoeAbsorb'&&elapsed<AOE_ABSORB_MS){
      const anchor=absorbAnchor||{x:fx.toX,y:fx.toY};
      ctx.save();ctx.globalAlpha=1;drawAoeAbsorb(ctx,x,y,width/2+anchor.x-camera.x,height/2+anchor.y-camera.y,fx.r||60,elapsed/AOE_ABSORB_MS,fx.seed,reduced);ctx.restore();
    }
    if(fx.type==='betray'&&elapsed<BETRAY_MS){ctx.save();ctx.globalAlpha=1;drawBetray(ctx,x,y,width/2+(fx.toX??fx.x)-camera.x,height/2+(fx.toY??fx.y)-camera.y,elapsed,fx.seed||0,reduced);ctx.restore();}
    if(fx.type==='turretGate'&&elapsed<GATE_MS){ctx.save();ctx.globalAlpha=1;drawTurretGate(ctx,x,y,width/2+(fx.toX??fx.x)-camera.x,height/2+(fx.toY??fx.y)-camera.y,elapsed,reduced);ctx.restore();}
    if(fx.type==='aoeRelease'&&elapsed<AOE_RELEASE_MS){ctx.save();ctx.globalAlpha=1;drawAoeRelease(ctx,x,y,fx.r||60,elapsed,fx.seed,reduced);ctx.restore();}
    const deflect=fx.type==='deflect'&&elapsed<effectArt.deflectImpact.duration
      &&paintProcessedEffect(ctx,'deflectImpact',x,y,46,elapsed,{angle:fx.seed,reduced});
    if(fx.type==='heal'&&elapsed<400){
      for(let i=0;i<(reduced?1:3);i++)paintProcessedEffect(ctx,'healingMote',x+(i-1)*12,y-(reduced?8:elapsed/22)-i*5,20,elapsed,{reduced});
    }
    if(fx.type==='bleed'&&elapsed<400){
      const variant=Math.floor((fx.seed||0)*17)%4;
      paintProcessedEffect(ctx,'bleedDroplet',x+(reduced?0:Math.sin(fx.seed)*elapsed/30),y+(reduced?0:elapsed/25),18,0,{variant,reduced});
    }
    const hitArt=(fx.type==='impact'||fx.type==='kill')&&AUGMENT_HIT_SHEETS[fx.aug];
    if(hitArt&&elapsed<effectArt[hitArt[0]].duration){
      const contact=fx.aug==='colossusDescent'&&Number.isFinite(fx.fromX)&&Number.isFinite(fx.fromY);
      const angle=contact?Math.atan2(fx.y-fx.fromY,fx.x-fx.fromX):0;
      const offset=contact?hitArt[1]*.16:0;
      paintProcessedEffect(ctx,hitArt[0],x+Math.cos(angle)*offset,y+Math.sin(angle)*offset,hitArt[1],elapsed,{angle,reduced});
    }
    if(fx.type==='kill'&&elapsed<KILL_BURST_MS)drawKillBurst(ctx,fx,x,y,elapsed,reduced);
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
      const burstArt={devourerStar:'art412',escape:'art413',timeStop:'art422',selfDestruct:'art424'}[fx.type];
      if(burstArt)paintProcessedEffect(ctx,burstArt,x,y,fx.r*2,elapsed,{reduced});
    }
    if(fx.type==='lightning'&&fx.aug==='soulBond'&&elapsed<260){
      drawAugmentTransfer(ctx,'art425',fx,x,y,camera,width,height,elapsed,reduced);
    }
    if((fx.type==='impact'||fx.type==='kill')&&['wallPinStun','wallImpact'].includes(fx.aug)&&elapsed<320){
      const angle=Math.abs(fx.x)>Math.abs(fx.y)?(fx.x>0?Math.PI:0):(fx.y>0?-Math.PI/2:Math.PI/2);
      paintProcessedEffect(ctx,'art418',x,y,80,elapsed,{angle,reduced});
    }
    if(fx.type==='battleRhythm'&&elapsed<360){
      paintProcessedEffect(ctx,'criticalImpact',x,y-35,46,elapsed,{left:360-elapsed,reduced});
    }
    if(fx.type==='slam'&&elapsed<GROUND_SLAM_MS)drawGroundSlam(ctx,fx,x,y,elapsed,reduced,slamPalette);
    if(!reduced){
      if(['level','shockwave','shield'].includes(fx.type)&&!(fx.bladeContact&&fx.type==='shield')){
        const duration=fx.type==='shockwave'?450:650;
        if(elapsed<duration){const t=elapsed/duration;circle(ctx,x,y,12+t*(fx.type==='shockwave'?110:fx.type==='level'?140:60),null,color,3*(1-t)+.5);}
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
      const RINGS={turret:[34,'#e6c87f',350],ignite:[50,'#ff8a3d',500],corpse:[90,'#d9a7ff',450]};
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
      if(fx.type==='smite'&&elapsed<260){
        const f=1-elapsed/260;
        ctx.save();ctx.translate(x,y-130);
        skillZoneFx.isolated(ctx,pixels=>{
          pixels.strokeStyle='#fff1a8';pixels.lineWidth=4*f+1;pixels.beginPath();pixels.moveTo(8,-130);
          for(let i=1;i<6;i++)pixels.lineTo(Math.sin(fx.seed*9+i*2.1)*12,-130+i*52);
          pixels.stroke();
        });
        ctx.restore();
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
  sprite(ctx, knightBodyKey(body.key, activeSkinId), -width / 2, -height / 2, width, height, body.frame, body.frames);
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
  rush:'러시 웨이브',convoy:'황금 호송대',blood:'피의 제단 · 체력 20%',ward:'수호 거점 · 8초 유지',
};
function drawFieldEvent(ctx,event,camera,width,height){
  if (!event) return;
  const dx=event.x-camera.x,dy=event.y-camera.y;
  const scale=Math.min(1,Math.max(1,width/2-72)/Math.abs(dx),Math.max(1,height/2-42)/Math.abs(dy));
  const x=width/2+dx*scale,y=height/2+dy*scale;
  const progress=event.goal?` · ${event.kills}/${event.goal}`:event.kind==='ward'?` · ${Math.floor(event.progress*8)}/8초`:'';
  ctx.save();
  if (scale<1) {
    ctx.save();
    ctx.translate(x,y);
    ctx.rotate(Math.atan2(dy,dx));
    ctx.fillStyle='#ffe395';
    ctx.beginPath();
    ctx.moveTo(10,0);ctx.lineTo(-7,-6);ctx.lineTo(-7,6);ctx.fill();
    ctx.restore();
  } else if (event.r) {
    const color=event.kind==='blood'?'#ff9586':'#92e4d3';
    circle(ctx,x,y,event.r,event.kind==='blood'?'#ff958626':'#92e4d326',color,2);
    if (event.progress>0) {
      ctx.strokeStyle=color;ctx.lineWidth=4;
      ctx.beginPath();ctx.arc(x,y,event.r+5,-Math.PI/2,-Math.PI/2+Math.PI*2*event.progress);ctx.stroke();
    }
  }
  ctx.font='700 12px Galmuri11, monospace';
  ctx.textAlign='center';ctx.lineWidth=3;ctx.strokeStyle='#172127';ctx.fillStyle='#fff2c6';
  const label=`${FIELD_EVENT_LABELS[event.kind]} · ${event.left}초${progress}`;
  const labelX=Math.max(84,Math.min(width-84,x));
  const labelY=Math.max(16,y-(scale===1?event.r:0)-14);
  ctx.strokeText(label,labelX,labelY);
  ctx.fillText(label,labelX,labelY);
  ctx.restore();
}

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
    if (deathElapsed===undefined) drawFieldEvent(ctx,map.fieldEvent,camera,width,height);
    const enemyStatusTime=map.enemyMotion.stampAt(time)??sNow;
    const playerStatusTime=map.playerMotion.stampAt(time)??sNow;
    for(const [id,stamp] of seenShieldBreaks)if(sNow-stamp>=1000)seenShieldBreaks.delete(id);
    showShieldBreak(me.id,me.shieldBreakAt,me.pos,me.r,sNow,time);
    if (lastPlayer && lastPlayer.id === me.id && me.hp < lastPlayer.hp) addEffect('hurt',{...me.pos,id:me.id},`−${Math.ceil(lastPlayer.hp-me.hp)}`,time);
    if(lastPlayer && !lastPlayer.reviveUsed && me.reviveUsed)addEffect('level',me.pos,'불사');
    lastPlayer = {id: me.id, hp: me.hp,reviveUsed:me.reviveUsed};
    absorbAnchor = me.pos;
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
        if (!paintProcessedEffect(ctx, isSeal ? 'bossSealPickup' : 'transcendentEssencePickup', sx, sy, 18, time, { reduced })) {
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
          ctx.fillRect(sx - 15, sy - 15, 30, 30);
          ctx.restore();
        }
        if (!paintProcessedEffect(ctx, 'emeraldShardPickup', sx, sy, orb.jackpot ? 26 : 18, time, { reduced })) {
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
    const quietFx=!!holdDeathPose;
    if(!quietFx)drawHitContacts(ctx,camera,width,height,time,reduced,false,me);
    const liveIds = new Set();
    renderPlayers.forEach(row => {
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
      drawSkillZones(ctx,me,size,time,reduced);
    }
    lastEnemyList=renderEnemies;
    drawOrder(renderEnemies).forEach(e => drawEnemy(ctx, e, me, size, time, reduced, enemyStatusTime));
    if(!quietFx)drawSkillZones(ctx,me,size,time,reduced,map.skillZones,me,true);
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
    if(!quietFx)effects.forEach(fx=>{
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
      actor(ctx, me, true, width / 2, height / 2, time, reduced,{skinId:activeSkinId,skillZones:quietFx?null:map.skillZones});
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
      const sk = me.skills || {};
      if (sk.fervorStacks > 0) {
        const stacks = Math.min(25, sk.fervorStacks);
        const pips = Math.ceil(stacks / 5);
        ctx.save();
        for (let i = 0; i < pips; i++) {
          ctx.fillStyle = '#fde047';
          ctx.strokeStyle = '#78350f';
          ctx.lineWidth = 1;
          const px = width / 2 + 28, py = height / 2 + 12 - i * 6;
          ctx.fillRect(px, py, 8, 4);
          ctx.strokeRect(px, py, 8, 4);
        }
        ctx.restore();
      }
      if (!me.lobby && Array.isArray(sk.gambleFx) && sk.gambleFx.length) {
        ctx.save();
        ctx.font = 'bold 12px monospace, sans-serif';
        ctx.textAlign = 'center';
        let idx = 0;
        for (const gx of sk.gambleFx) {
          if (gx.until <= time) continue;
          const alpha = Math.max(0, Math.min(1, (gx.until - time) / 400));
          const sx = gx.x != null ? width / 2 + gx.x - camera.x : width / 2;
          const sy = (gx.y != null ? height / 2 + gx.y - camera.y : height / 2 - 42) - idx * 16;
          idx++;
          ctx.globalAlpha = alpha;
          const text = gx.kind === 'slot' ? `[${(gx.data?.reels || []).map(r => r === 'sword' ? '검' : r === 'bolt' ? '⚡' : '♥').join(' ')}]`
            : gx.kind === 'd20' ? `D20: ${gx.roll}`
            : gx.kind === 'coin' ? (gx.mode === 'edge' ? '동전 섬!' : gx.mode === 'heads' ? '앞면!' : '뒷면!')
            : gx.kind === 'card' ? `카지노: ${gx.rule}`
            : gx.kind === 'dice' ? `주사위 ${gx.roll}`
            : gx.kind === '777' ? '777!' : '';
          if (text) {
            ctx.fillStyle = '#09151d';
            ctx.fillText(text, sx + 1, sy + 1);
            ctx.fillStyle = gx.kind === 'd20' && gx.roll === 1 ? '#c084fc' : '#fde047';
            ctx.fillText(text, sx, sy);
          }
        }
        ctx.restore();
      }
    }
    else drawPlayerDeath(ctx, me, width / 2, height / 2, time, deathElapsed, reduced, holdDeathPose);
    if(!quietFx){
      feedback(ctx, camera, width, height, time, reduced, activeSwordEffects().slam);
      drawHitContacts(ctx,camera,width,height,time,reduced,true);
    }
    trails.forEach((trail,id)=>{if(time-trail.seen>1000)trails.delete(id);});
  }

}

export function arenaZoom(size) {
  if (!size || !size.width || !size.height) return 1;
  return Math.max(0.55, Math.min(1, size.width / 860, size.height / 600));
}

// Draw directly at the device resolution configured by Canvas. Text, effects,
// camera motion and blade transforms are never downsampled with the assets.
// cameraAt: 로비처럼 카메라를 영웅이 아닌 고정된 월드 지점에 둘 때 쓴다. 영웅 중심으로 넓게 그린 뒤
// 화면을 옮겨 붙이므로, 영웅을 화면 가운데에 두고 짠 그리기 코드를 그대로 쓴다.
export default function draw(ctx, me, size, time, reduced, {deathElapsed, holdDeathPose = false, zoomScale = 1, cameraAt = null} = {}) {
  if (!size.width || !size.height) return;
  activeSkinId = (me?.runMetaState ?? getMetaState()).equippedSkin ?? null;
  activeSkinTime = reduced ? null : time;
  const zoom = arenaZoom(size) * zoomScale;
  const pointerScale = finePointer?.matches ? 1.75 : 1;
  renderPlayers=map.playerMotion.sample(time);renderEnemies=map.enemyMotion.sample(time);
  const enemyStatusTime=map.enemyMotion.stampAt(time)??map.serverNow();
  const activeBoss=me&&deathElapsed===undefined&&!cameraAt&&renderEnemies.find(e=>e.tier==='boss'&&e.hp>0&&!(e.spawnUntil>enemyStatusTime));
  if(activeBoss){
    const id=bossEncounterId(activeBoss);
    if(bossIntro?.id!==id)bossIntro={id,at:time,name:ENEMY_NAMES[activeBoss.type]||activeBoss.type};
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
    for(let i=0;i<renderEnemies.length;i++){
      const e=renderEnemies[i];
      if(e.hp>0&&!(e.spawnReadyAt>enemyStatusTime)&&!e.passThrough&&!hasIntangibleBody(e)&&Math.abs(e.x-mx)<=halfW&&Math.abs(e.y-my)<=halfH)visual.push(e);
    }
    for(let i=0;i<renderPlayers.length;i++){
      const p=renderPlayers[i];
      if(p._id!==me.id&&p.hp>0&&Math.abs(p.x-mx)<=halfW&&Math.abs(p.y-my)<=halfH){
        p.kind='player';
        visual.push(p);
      }
    }
    separateBodies(visual,{impulses:false,iterations:8,mode:me.mode});
  }
  syncFrameLookups(renderEnemies, time);
  ctx.save();
  if(!reduced&&!holdDeathPose){
    const recent=effects.filter(fx=>['impact','kill','hurt','shockwave'].includes(fx.type)&&time-fx.born<150);
    if(recent.length){const fx=recent[recent.length-1],fade=1-(time-fx.born)/150,force=fx.type==='hurt'?3:fx.type==='kill'?2.5:1.2;ctx.translate(Math.sin(time*.13)*force*fade,Math.cos(time*.17)*force*fade);}
  }
  if (viewShift) ctx.translate(viewShift.x, viewShift.y);
  if (zoom !== 1) ctx.scale(zoom, zoom);
  hideEnemyWarnings=!!holdDeathPose;
  hideHealthBars=!!cameraAt;
  try{drawWorld(ctx, me, world, time, reduced, deathElapsed, holdDeathPose, pointerScale);}
  finally{hideEnemyWarnings=false;hideHealthBars=false;}
  if (!me) {ctx.restore();return;}
  ctx.textAlign='center';
  if(!holdDeathPose)effects.forEach(fx => {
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
    bossBar(ctx,size,me,zoom,time,reduced,pointerScale);
    drawGoldenPointers(ctx,size,me,zoom,time,reduced,pointerScale);
    if(activeBoss)drawBossIntro(ctx,size,time,reduced);
  }
}

export function drawEffectSample(ctx,{hazards,zones,walls},size,time,reduced){
  const camera={id:'effect-sample',pos:{x:size.width/2,y:size.height/2}};
  if(hazards)drawHazards(ctx,camera,size,time,reduced,{at:time,list:hazards});
  if(zones||walls)drawSkillZones(ctx,camera,size,time,reduced,{at:time,list:zones,walls});
}

// Enemy lab (bestiary page): draw one simulation with the in-game renderer.
// `scene` is a /lab/state entry received at performance.now() `at`; the view
// is centred between the dummy player and the enemy, zoomed by `zoom`.
export function drawLabScene(ctx,scene,size,time,{at=time,zoom=1,reduced=false,simple=false,enemies:sampledEnemies=null,dummy:sampledDummy=null,player=null,projectiles=null,camera=null,cameraMode='player',dt=1/60,delay=0,showBladeHitboxes=false}={}){
  activeSkinId = (player?.runMetaState ?? getMetaState()).equippedSkin ?? null;
  activeSkinTime = reduced ? null : time;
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
  const saved=renderEnemies;renderEnemies=enemies;
  syncFrameLookups(enemies, time);
  ctx.save();ctx.scale(zoom,zoom);
  // Floor grid batched into a single path so dozens of thumbnails stay fast.
  ctx.strokeStyle='#1c2f37';ctx.lineWidth=1/zoom;ctx.beginPath();
  for(let gx=Math.floor((cx-world.width/2)/80)*80;gx<cx+world.width/2;gx+=80){const x=world.width/2+gx-cx;ctx.moveTo(x,0);ctx.lineTo(x,world.height);}
  for(let gy=Math.floor((cy-world.height/2)/80)*80;gy<cy+world.height/2;gy+=80){const y=world.height/2+gy-cy;ctx.moveTo(0,y);ctx.lineTo(world.width,y);}
  ctx.stroke();
  const fxReduced=reduced||simple;
  const labStatusTime=Number.isFinite(scene.t)?scene.t+time-at:Date.now();
  if(!simple)drawBossArena(ctx,me.pos,world,time,fxReduced,scene.bossRing,labStatusTime,scene.stageTheme);
  for(const orb of scene.orbs||[]){
    if(orb.kind==='chest')drawChest(ctx,orb,world.width/2+orb.x-cx,world.height/2+orb.y-cy,time,fxReduced);
  }
  drawHazards(ctx,me,world,time,fxReduced,{list:scene.hazards||[],at:at+delay},showBladeHitboxes);
  const dx=world.width/2+d.x-cx,dy=world.height/2+d.y-cy;
  const hero=player?player:{id:`lab-dummy-${scene.type}`,pos:{x:d.x,y:d.y},r:d.r,hp:1,hpmax:1,speed:{x:(d.vx||0)/30,y:(d.vy||0)/30},sw_angle:d.sw_angle,sw_r:d.sw_r,sw_w:d.sw_w,sw_h:d.sw_h,blades:[]};
  const zoneOwner=player||{id:'lab-dummy',pos:hero.pos};
  const skillZones={list:scene.skillZones,walls:scene.walls,decoys:scene.decoys,tamedVariants:scene.tamedVariants,at,bladeOwner:zoneOwner.id};
  if(skillZones.list?.length||skillZones.walls?.length||skillZones.decoys?.length||skillZones.tamedVariants?.length)
    drawSkillZones(ctx,me,world,time,fxReduced,skillZones,zoneOwner);
  if(player){
    drawChronoField(ctx,player,world.width/2+player.pos.x-cx,world.height/2+player.pos.y-cy,time,fxReduced);
    drawGravityField(ctx,player,world.width/2+player.pos.x-cx,world.height/2+player.pos.y-cy,time,fxReduced);
    drawDetachedBlades(ctx,player,{x:cx,y:cy},world,time,fxReduced);
    effects.forEach(fx=>{
      if(fx.type!=='levelUp')return;
      const pos=fx.targetId===player.id?player.pos:fx;
      drawPixelLevelUpAura(ctx,world.width/2+pos.x-cx,world.height/2+pos.y-cy,Math.max(0,time-fx.born),fxReduced,fx.seed);
    });
  }
  const statusDelay=player?0:delay;
  const fieldSlow=player?player.hazardSlow<1:hazardForces((scene.hazards||[]).map(h=>({
    ...h,armIn:h.armIn-(time-at-statusDelay),left:h.left-(time-at-statusDelay),
  })),d.x,d.y,d.r).slow<1;
  const hitCamera={x:cx,y:cy};
  drawHitContacts(ctx,hitCamera,world.width,world.height,time,fxReduced,false,hero);
  actor(ctx,hero,true,dx,dy,time,fxReduced,{debuffs:player?scene.dummy?.debuffs:d.debuffs,debuffNow:labStatusTime-statusDelay,fieldSlow,skinId:activeSkinId,skillZones});
  if(showBladeHitboxes)drawPlayerBladeBounds(ctx,hero,dx,dy);
  lastEnemyList=enemies;
  drawOrder(enemies).forEach(e=>drawEnemy(ctx,e,me,world,time,fxReduced,labStatusTime-delay,hero,showBladeHitboxes));
  drawSkillZones(ctx,me,world,time,fxReduced,skillZones,zoneOwner,true);
  drawHoundBlades(ctx,hero,dx,dy,time,fxReduced);
  const renderTime=time-delay;
  for(const shot of projectiles?projectiles.list||[]:scene.projectiles||[]){
    if(shot.firstSeenAt>renderTime||shot.endedAt<=renderTime)continue;
    const pos=projectiles?shotAt(shot,renderTime):{x:shot.x+shot.vx*ahead,y:shot.y+shot.vy*ahead};
    const x=world.width/2+pos.x-cx,y=world.height/2+pos.y-cy;
    drawProjectile(ctx,shot,x,y,isSwordsaintWave(shot)?renderTime:time,fxReduced,false,shotTint(shot,player),{variantTime:time,showBladeHitboxes});
  }
  feedback(ctx,hitCamera,world.width,world.height,time,fxReduced,(player?activeSwordEffects():swordSkinEffects.default).slam);
  drawHitContacts(ctx,hitCamera,world.width,world.height,time,fxReduced,true);
  ctx.textAlign='center';
  effects.forEach(fx=>{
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
  renderEnemies=saved;
  const boss=enemies.find(e=>e.tier==='boss'&&e.hp>0&&!(e.spawnUntil>labStatusTime-delay));
  if(boss){
    const group=enemies.filter(e=>e.hp>0&&(e.id===boss.id||(boss.type==='gatekeeper'&&e.id===boss.pairId)));
    const health=group.reduce((n,e)=>n+e.hp,0),maximum=boss.hpmax*(boss.type==='gatekeeper'?2:1);
    const isVariant=group.some(hasEnemyVariant);
    const x=isVariant?22:8,w=size.width-x-8;
    ctx.fillStyle='#3a1a18';ctx.fillRect(x,8,w,5);
    drawHealthFill(ctx,`lab-boss:${boss.id}`,x,8,w,5,health,maximum,isVariant?variantHealthColor(group.find(hasEnemyVariant)):HEALTH_COLOR,time,fxReduced,combinedDotDamage(group));
    if(boss.armor>1)drawVulnerableBar(ctx,x,8,w,5,time,fxReduced);
    if(isVariant)drawVariantHealthMark(ctx,x,10.5,group.find(hasEnemyVariant));
  }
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
