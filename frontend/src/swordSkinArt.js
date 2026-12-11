import crimsonSovereignUrl from './assets/pixel/weapons/skin-crimson-sovereign.png';
import astralEclipseUrl from './assets/pixel/weapons/skin-astral-eclipse.png';
import prismKaleidoscopeUrl from './assets/pixel/weapons/skin-prism-kaleidoscope.png';
import hellfireObsidianUrl from './assets/pixel/weapons/skin-hellfire-obsidian.png';
import gildedAegisUrl from './assets/pixel/weapons/skin-gilded-aegis.png';
import swordsaintKnightUrl from './assets/pixel/knight-swordsaint/knight.png';
import swordsaintKnightWalkUrl from './assets/pixel/knight-swordsaint/knight-walk.png';
import swordsaintKnightDirectionsUrl from './assets/pixel/knight-swordsaint/knight-directions.png';
import swordsaintKnightCastUrl from './assets/pixel/knight-swordsaint/knight-thrust.png';
import swordsaintKnightFallUrl from './assets/pixel/knight-swordsaint/knight-fall.png';
import swordsaintKnightDashUrl from './assets/pixel/knight-swordsaint/knight-dash.png';
import swordsaintKnightHurtUrl from './assets/pixel/knight-swordsaint/knight-hurt.png';

export const SWORDSAINT_SKIN = 'skin_swordsaint_blade';
export const swordsaintKnightArt = {
  knight: swordsaintKnightUrl,
  knightWalk: swordsaintKnightWalkUrl,
  knightDirections: swordsaintKnightDirectionsUrl,
  knightCast: swordsaintKnightCastUrl,
  knightFall: swordsaintKnightFallUrl,
  knightDash: swordsaintKnightDashUrl,
  knightHurt: swordsaintKnightHurtUrl,
};

export const swordSkinArt = {
  skin_crimson_sovereign: { url: crimsonSovereignUrl, guardRow: 92 },
  skin_astral_eclipse: { url: astralEclipseUrl, guardRow: 92 },
  skin_prism_kaleidoscope: { url: prismKaleidoscopeUrl, guardRow: 88 },
  skin_hellfire_obsidian: { url: hellfireObsidianUrl, guardRow: 95 },
  skin_gilded_aegis: { url: gildedAegisUrl, guardRow: 88 },
};

export const swordSkinEffects = {
  default: {
    slam: {body: '#6696bd', edge: '#afd6ef', spark: '#e1f4ff'},
    cut: {body: '126,184,227', edge: '213,241,255', shard: '178,216,255', sheetFilter: 'sepia(1) saturate(1.5) hue-rotate(165deg)', useOriginalNeedle: true},
  },
  [SWORDSAINT_SKIN]: {
    slam: {body: '#19171e', edge: '#9f826c', spark: '#785d4e', smoke: true, mark: 'bell'},
    cut: {body: '28,23,34', edge: '188,153,127', shard: '90,65,60', sheetFilter: 'sepia(1) saturate(.65) brightness(.67)', needleEdge: '157,117,95'},
    hit: {fill: '#17131c', stroke: '#d9a441', toll: {color: '#d9a441', shade: '#2a1c10'}},
  },
  skin_crimson_sovereign: {
    slam: {body: '#9b1742', edge: '#f15c8e', spark: '#ffb1cb', mark: 'crown'},
    cut: {body: '172,27,75', edge: '255,154,188', shard: '238,75,136', sheetFilter: 'sepia(1) saturate(2.3) hue-rotate(289deg)'},
    hit: {shape: 'slash', fill: '#e0245e', stroke: '#4a0718', accent: '#ff9abc'},
  },
  skin_astral_eclipse: {
    slam: {body: '#5346ad', edge: '#b1a0fa', spark: '#e3d9ff', mark: 'moon'},
    cut: {body: '104,86,210', edge: '206,191,255', shard: '169,151,255', sheetFilter: 'sepia(1) saturate(1.9) hue-rotate(215deg)'},
    hit: {shape: 'crescent', fill: '#e4dcff', stroke: '#3b2f8f', accent: '#fff6c8'},
    ghost: [
      {offset: 0, spread: 1.25, color: '#6151ce', alpha: .21},
      {offset: -.52, spread: .1, color: '#a597ff', alpha: .75},
      {offset: .58, spread: .09, color: '#7968df', alpha: .64},
      {offset: 0, spread: .13, color: '#e4dcff', alpha: .85},
    ],
  },
  skin_prism_kaleidoscope: {
    slam: {body: '#663b98', edge: '#b781f2', spark: '#e9d4ff', mark: 'kaleido'},
    cut: {body: '125,69,185', edge: '222,186,255', shard: '173,107,235', sheetFilter: 'sepia(1) saturate(2) hue-rotate(232deg)'},
    hit: {shape: 'shards', stroke: '#2c1a44'},
  },
  skin_hellfire_obsidian: {
    slam: {body: '#1c1216', edge: '#dc2626', spark: '#ff4d4d', mark: 'lava'},
    cut: {body: '28,16,20', edge: '255,68,68', shard: '185,28,28', sheetFilter: 'sepia(1) saturate(3.2) hue-rotate(316deg) brightness(.72)'},
    hit: {shape: 'crack', fill: '#140d10', stroke: '#3a0a0a', accent: '#ff4444'},
    ignite: {glow: '#24080d', embers: ['#1b1115', '#7f1d1d', '#dc2626', '#ff4444'], ignitionEdge: .27, fall: true},
  },
  skin_gilded_aegis: {
    slam: {body: '#927931', edge: '#f3d77b', spark: '#fff0ba', mark: 'crest'},
    cut: {body: '192,157,57', edge: '255,233,160', shard: '245,203,92', sheetFilter: 'sepia(1) saturate(2.5) hue-rotate(8deg)'},
    hit: {shape: 'shield', fill: '#ffe9a8', stroke: '#8a6418', accent: '#b07a1e'},
  },
};
