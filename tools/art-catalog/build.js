#!/usr/bin/env node
'use strict';

const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..', '..');
const bestiary = require(path.join(ROOT, 'backend/src/game/bestiary.js'));
const enemiesMod = require(path.join(ROOT, 'backend/src/game/enemies.js'));
const enemyNames = require(path.join(ROOT, 'frontend/src/enemyNames.js'));
const {
  CHARACTER_EXTRA_SHEETS,
  BOSS_ELITE_ANIMATIONS,
} = require('./bossEliteAnimations.js');
const {
  MONSTER_EXTRA_SHEETS,
  PART_IDS,
  MONSTER_ANIMATIONS,
} = require('./monsterAnimations.js');

const VARIANT_MIRROR_SHEETS = new Set(['gatekeeperB', 'gatekeeperBMace']);
const ENV_ASSET_TYPES = new Set(['tile', 'map', 'backdrop']);

function readPngSize(absPath) {
  if (!fs.existsSync(absPath)) return null;
  const buf = fs.readFileSync(absPath);
  if (buf.length < 24) return null;
  if (buf.toString('hex', 0, 8) !== '89504e470d0a1a0a') return null;
  return [buf.readUInt32BE(16), buf.readUInt32BE(20)];
}

function parseSheetArtFile(relPath) {
  const src = fs.readFileSync(path.join(ROOT, relPath), 'utf8');
  const imports = {};
  for (const m of src.matchAll(/^import\s+(\w+)\s+from\s+'([^']+)';/gm)) {
    imports[m[1]] = m[2].replace(/^\.\//, 'frontend/src/');
  }
  const sheets = {};
  for (const m of src.matchAll(/^\s+(\w+):\s*\{([^}]+)\}/gm)) {
    const key = m[1];
    const body = m[2];
    const urlVar = body.match(/url:\s*(\w+)/)?.[1];
    const frames = Number(body.match(/frames:\s*(\d+)/)?.[1] || 1);
    const cols = Number(body.match(/cols:\s*(\d+)/)?.[1] || frames);
    const rows = Number(body.match(/rows:\s*(\d+)/)?.[1] || 1);
    const duration = Number(body.match(/duration:\s*(\d+)/)?.[1] || 0);
    const mode = body.match(/mode:\s*'([^']+)'/)?.[1] || 'static';
    const sideways = /sideways:\s*true/.test(body);
    const asset = urlVar && imports[urlVar] ? imports[urlVar] : null;
    const sheetSize = asset ? readPngSize(path.join(ROOT, asset)) : null;
    const frameSize = sheetSize && cols > 0 && rows > 0
      ? [Math.round(sheetSize[0] / cols), Math.round(sheetSize[1] / rows)]
      : null;
    sheets[key] = {
      key,
      asset,
      frames,
      duration_ms: duration,
      mode,
      ...(sideways ? { sideways: true } : {}),
      sheet_size: sheetSize,
      frame_size: frameSize,
    };
  }
  return sheets;
}

function parseDrawSpritesStatic() {
  const src = fs.readFileSync(path.join(ROOT, 'frontend/src/drawSprites.js'), 'utf8');
  const imports = {};
  for (const m of src.matchAll(/^import\s+(\w+)\s+from\s+'([^']+)';/gm)) {
    imports[m[1]] = m[2].replace(/^\.\//, 'frontend/src/');
  }
  const map = {};
  for (const m of src.matchAll(/^\s+(\w+):\s*(\w+Url)\b/gm)) {
    const key = m[1];
    const asset = imports[m[2]];
    if (!asset) continue;
    const sheetSize = readPngSize(path.join(ROOT, asset));
    map[key] = {
      asset,
      frames: 1,
      duration_ms: 0,
      mode: 'static',
      sheet_size: sheetSize,
      frame_size: sheetSize,
    };
  }
  return map;
}

function parseCodeMotions() {
  const src = fs.readFileSync(path.join(ROOT, 'frontend/src/enemyMotion.js'), 'utf8');
  const extractSet = (name) => {
    const m = src.match(new RegExp(`const ${name}=new Set\\(\\[([\\s\\S]*?)\\]\\);`));
    if (!m) return new Set();
    return new Set([...m[1].matchAll(/'([^']+)'/g)].map((x) => x[1]));
  };
  const extractObjKeys = (name) => {
    const m = src.match(new RegExp(`const ${name}=\\{([\\s\\S]*?)\\};`));
    if (!m) return new Set();
    return new Set([...m[1].matchAll(/(\w+)\s*:/g)].map((x) => x[1]));
  };
  return {
    shooter: extractObjKeys('SHOOTERS'),
    slammer: extractSet('SLAMMERS'),
    lifter: extractSet('LIFTERS'),
    shaker: extractSet('SHAKERS'),
    dasher: extractObjKeys('DASHES'),
  };
}

function buildManifestIndex(manifest) {
  const byAsset = new Map();
  for (const item of manifest) {
    const runtimeAsset = item.runtime && item.runtime.asset;
    if (runtimeAsset) byAsset.set(runtimeAsset, item);
  }
  return byAsset;
}

function enrichSheet(sheet, manifestByAsset) {
  const out = { ...sheet };
  delete out.key;
  const m = sheet.asset ? manifestByAsset.get(sheet.asset) : null;
  if (m) {
    out.manifest_id = m.id;
    if (Array.isArray(m.frames_description) && m.frames_description.length > 0) {
      out.frames_description = m.frames_description;
    }
  }
  return out;
}

function classifyAnimationStatus(sheets) {
  const entries = Object.entries(sheets).filter(([k]) => !VARIANT_MIRROR_SHEETS.has(k));
  if (entries.length === 0) return 'procedural_only';
  const animated = entries.filter(([, s]) => s.frames > 1);
  if (animated.length === 0) return 'static_only';
  if (animated.length >= 3) return 'multi_sheets';
  if (animated.length >= 2) return 'partial_sheets';
  return 'basic_sheet';
}

function findRelatedEffects(id, sheetPaths, manifest) {
  const sheetBasenames = sheetPaths.filter(Boolean).map((p) => path.basename(p));
  const seen = new Set();
  const related = [];
  const idRe = new RegExp(`\\b${id}\\b`);
  for (const item of manifest) {
    if (item.asset_type === 'body' || ENV_ASSET_TYPES.has(item.asset_type)) continue;
    let matched = false;
    const sources = Array.isArray(item.sources) ? item.sources : [];
    if (sources.some((s) => idRe.test(String(s)))) matched = true;
    const refs = Array.isArray(item.reference_subjects) ? item.reference_subjects : [];
    if (!matched && refs.some((r) => sheetBasenames.some((bn) => String(r.path || '').endsWith(bn)))) {
      matched = true;
    }
    if (matched && !seen.has(item.id)) {
      seen.add(item.id);
      related.push({
        id: item.id,
        name: item.name,
        asset_type: item.asset_type || 'effect',
        frames: item.frames || 1,
        duration_ms: item.duration_ms || 0,
        mode: item.mode || 'once',
        status: item.status || '',
        connected: Boolean(item.runtime && item.runtime.connected),
      });
    }
  }
  return related;
}

function buildCharacterList(entries, extraMap, animMap, sheetArt, staticSprites, codeMotions, manifest, manifestByAsset) {
  return entries.map(({ id, tier }) => {
    const sheets = {};
    const baseSheet = sheetArt[id] || staticSprites[id] || null;
    if (baseSheet) sheets[id] = enrichSheet(baseSheet, manifestByAsset);
    for (const extraKey of extraMap[id] || []) {
      const s = sheetArt[extraKey] || staticSprites[extraKey];
      if (s) sheets[extraKey] = enrichSheet(s, manifestByAsset);
    }
    const cm = [];
    for (const [tag, set] of Object.entries(codeMotions)) {
      if (set.has(id)) cm.push(tag);
    }
    const animations = animMap[id] || [];
    const sheetPaths = Object.values(sheets).map((s) => s.asset);
    const relatedEffects = findRelatedEffects(id, sheetPaths, manifest);
    const patterns = enemyNames.BOSS_PATTERNS && enemyNames.BOSS_PATTERNS[id]
      ? enemyNames.BOSS_PATTERNS[id]
      : undefined;

    const entry = {
      id,
      name: (enemyNames.ENEMY_NAMES && enemyNames.ENEMY_NAMES[id]) || id,
      tier,
      summary: (enemyNames.ENEMY_SUMMARY && enemyNames.ENEMY_SUMMARY[id]) || '',
      animation_status: classifyAnimationStatus(sheets),
      sheets,
      animations,
      code_motion: cm,
      related_effects: relatedEffects,
    };
    if (patterns) entry.patterns = patterns;
    return entry;
  });
}

function countBy(list, fn) {
  const out = {};
  for (const item of list) {
    const k = fn(item);
    out[k] = (out[k] || 0) + 1;
  }
  return out;
}

function buildEffectsCatalogs(manifest, effectArt, allEnemyIds, enemySheetBasenameToId) {
  const effectByAsset = new Map();
  for (const spec of Object.values(effectArt)) {
    if (spec.asset) effectByAsset.set(spec.asset, spec);
  }
  const enemyIdPattern = new RegExp(`\\b(${allEnemyIds.join('|')})\\b`, 'i');
  const enemySourceRe = /bestiary|bossElites|bossArenas|lateBoss|enemies\/|drawEnemies|drawVariants|drawHazards/;
  const skillSourceRe = /skillBook|skillZones|skillZoneFx|skillCasting|skillCombatHooks|skillDefense|skillPeriodic|batch\d+|gameRules|augments|spells|player|frameUpdater|skillIcon/i;

  const enemyEffects = [];
  const skillAugments = [];

  for (const item of manifest) {
    const assetType = item.asset_type || 'effect';
    if (assetType === 'body' || ENV_ASSET_TYPES.has(assetType)) continue;

    const runtimeAsset = (item.runtime && item.runtime.asset) || null;
    const rtSpec = runtimeAsset ? effectByAsset.get(runtimeAsset) : null;
    const frames = (rtSpec && rtSpec.frames) || (item.processing && item.processing.frames) || item.frames || 1;
    const durationMs = (rtSpec && rtSpec.duration_ms) || item.duration_ms || 0;
    const mode = (rtSpec && rtSpec.mode) || item.mode || (frames > 1 ? 'once' : 'static');
    const frameMs = frames > 0 && durationMs > 0 ? Math.round(durationMs / frames) : 0;

    const sources = Array.isArray(item.sources) ? item.sources : [];
    const refs = Array.isArray(item.reference_subjects) ? item.reference_subjects : [];
    const owners = new Set();
    for (const r of refs) {
      const bn = path.basename(String(r.path || ''));
      if (enemySheetBasenameToId.has(bn)) owners.add(enemySheetBasenameToId.get(bn));
    }
    const joinedSources = sources.join(' ');
    for (const eid of allEnemyIds) {
      const kebab = eid.replace(/([a-z])([A-Z])/g, '$1-$2').toLowerCase();
      const idTokenRe = new RegExp(`(?:^|-)(?:${eid}|${kebab})(?:-|$)`, 'i');
      if (new RegExp(`\\b${eid}\\b`).test(joinedSources) || idTokenRe.test(item.id)) {
        owners.add(eid);
      }
    }

    const refPaths = refs.map((r) => String(r.path || '')).join(' ');
    const isSkill = skillSourceRe.test(joinedSources) || skillSourceRe.test(refPaths) || assetType === 'icon';
    const isEnemy = !isSkill && (
      owners.size > 0 ||
      enemySourceRe.test(joinedSources) ||
      enemySourceRe.test(refPaths) ||
      enemyIdPattern.test(item.id)
    );

    const record = {
      id: item.id,
      name: item.name,
      asset_type: assetType,
      priority: item.priority || '',
      status: item.status || '',
      connected: Boolean(item.runtime && item.runtime.connected),
      runtime_key: (item.runtime && item.runtime.key) || (rtSpec && rtSpec.key) || null,
      asset: runtimeAsset,
      frames,
      mode,
      duration_ms: durationMs,
      frame_ms: frameMs,
      frame_size: (rtSpec && rtSpec.frame_size) || (item.processing && item.processing.frame_size) || item.frame_size || null,
      sheet_size: (rtSpec && rtSpec.sheet_size) || (item.processing && item.processing.sheet_size) || item.sheet_size || null,
      frames_description: Array.isArray(item.frames_description) ? item.frames_description : [],
      sources,
    };
    if (owners.size > 0) record.owners = [...owners].sort();

    if (isEnemy) enemyEffects.push(record);
    else skillAugments.push(record);
  }

  return { enemyEffects, skillAugments };
}

function writeJson(outPath, data) {
  fs.writeFileSync(outPath, JSON.stringify(data, null, 2) + '\n', 'utf8');
}

function main() {
  const manifest = JSON.parse(
    fs.readFileSync(path.join(ROOT, 'frontend/art-source/effect-image-plan/manifest.json'), 'utf8')
  );
  const sheetArt = parseSheetArtFile('frontend/src/enemySheetArt.js');
  const effectArt = parseSheetArtFile('frontend/src/effectArt.js');
  const staticSprites = parseDrawSpritesStatic();
  const codeMotions = parseCodeMotions();
  const manifestByAsset = buildManifestIndex(manifest);

  const outDir = path.join(ROOT, 'docs/art-catalog');
  fs.mkdirSync(outDir, { recursive: true });

  // 1. Bosses & Elites
  const bossEliteEntries = [
    ...bestiary.BOSSES.map((id) => ({ id, tier: 'boss' })),
    ...bestiary.ELITES.map((id) => ({ id, tier: 'elite' })),
  ];
  const bossEliteChars = buildCharacterList(
    bossEliteEntries,
    CHARACTER_EXTRA_SHEETS,
    BOSS_ELITE_ANIMATIONS,
    sheetArt,
    staticSprites,
    codeMotions,
    manifest,
    manifestByAsset
  );
  const bossesElitesDoc = {
    schema_version: 1,
    generated_from: [
      'frontend/src/enemySheetArt.js',
      'frontend/src/drawSprites.js',
      'frontend/src/enemyMotion.js',
      'frontend/src/drawVariants.js',
      'backend/src/game/bestiary.js',
      'frontend/src/enemyNames.js',
      'frontend/art-source/effect-image-plan/manifest.json',
    ],
    summary: {
      total: bossEliteChars.length,
      bosses: bossEliteChars.filter((c) => c.tier === 'boss').length,
      elites: bossEliteChars.filter((c) => c.tier === 'elite').length,
      by_animation_status: countBy(bossEliteChars, (c) => c.animation_status),
    },
    characters: bossEliteChars,
  };
  writeJson(path.join(outDir, 'bosses-elites.json'), bossesElitesDoc);

  // 2. Regular Monsters & Parts
  const bossEliteSet = new Set([...bestiary.BOSSES, ...bestiary.ELITES]);
  const allEnemyIds = Object.keys(enemiesMod.TYPES);
  const monsterEntries = allEnemyIds
    .filter((id) => !bossEliteSet.has(id))
    .map((id) => ({ id, tier: PART_IDS.has(id) ? 'part' : 'regular' }));
  const monsterChars = buildCharacterList(
    monsterEntries,
    MONSTER_EXTRA_SHEETS,
    MONSTER_ANIMATIONS,
    sheetArt,
    staticSprites,
    codeMotions,
    manifest,
    manifestByAsset
  );
  const monstersDoc = {
    schema_version: 1,
    generated_from: bossesElitesDoc.generated_from,
    summary: {
      total: monsterChars.length,
      regular: monsterChars.filter((c) => c.tier === 'regular').length,
      parts: monsterChars.filter((c) => c.tier === 'part').length,
      by_animation_status: countBy(monsterChars, (c) => c.animation_status),
    },
    characters: monsterChars,
  };
  writeJson(path.join(outDir, 'monsters.json'), monstersDoc);

  // Build basename -> enemyId map for effect owner detection
  const enemySheetBasenameToId = new Map();
  for (const c of [...bossEliteChars, ...monsterChars]) {
    for (const s of Object.values(c.sheets)) {
      if (s.asset) enemySheetBasenameToId.set(path.basename(s.asset), c.id);
    }
  }

  // 3 & 4. Enemy Effects & Skills/Augments
  const { enemyEffects, skillAugments } = buildEffectsCatalogs(
    manifest,
    effectArt,
    allEnemyIds,
    enemySheetBasenameToId
  );

  const enemyEffectsDoc = {
    schema_version: 1,
    generated_from: [
      'frontend/art-source/effect-image-plan/manifest.json',
      'frontend/src/effectArt.js',
    ],
    summary: {
      total: enemyEffects.length,
      connected: enemyEffects.filter((e) => e.connected).length,
      by_asset_type: countBy(enemyEffects, (e) => e.asset_type),
    },
    effects: enemyEffects,
  };
  writeJson(path.join(outDir, 'enemy-effects.json'), enemyEffectsDoc);

  const skillsAugmentsDoc = {
    schema_version: 1,
    generated_from: [
      'frontend/art-source/effect-image-plan/manifest.json',
      'frontend/src/effectArt.js',
    ],
    summary: {
      total: skillAugments.length,
      connected: skillAugments.filter((e) => e.connected).length,
      by_asset_type: countBy(skillAugments, (e) => e.asset_type),
    },
    items: skillAugments,
  };
  writeJson(path.join(outDir, 'skills-augments.json'), skillsAugmentsDoc);

  console.log('bosses-elites.json:', JSON.stringify(bossesElitesDoc.summary));
  console.log('monsters.json:', JSON.stringify(monstersDoc.summary));
  console.log('enemy-effects.json:', JSON.stringify(enemyEffectsDoc.summary));
  console.log('skills-augments.json:', JSON.stringify(skillsAugmentsDoc.summary));
}

main();
