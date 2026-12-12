import {effectArt} from './effectArt';

const TAU = Math.PI * 2;
let exhaustSprite = null;
function exhaustImage() {
  if (!exhaustSprite && typeof Image !== 'undefined') {
    exhaustSprite = new Image();
    exhaustSprite.src = effectArt.exhaustStatusFeet.url;
  }
  return exhaustSprite;
}
const DOT_HEALTH_COLORS = {poison:'#bc65ed', burn:'#ff9d47', bleed:'#ff6e86', rot:'#bc65ed', overheat:'#ffbd5e'};

export function dotHealthBands(dots, max, health) {
  if (!(max > 0) || !(health > 0) || !dots) return [];
  const bands = [];
  let edge = health;
  for (const [kind, damage] of Object.entries(dots)) {
    if (!(damage > 0) || edge <= 0) continue;
    const start = Math.max(0, edge - damage / max);
    bands.push({kind, start, width:edge-start, color:DOT_HEALTH_COLORS[kind]||'#eda5b4'});
    edge = start;
  }
  return bands;
}

function line(ctx, ...points) {
  ctx.beginPath();
  ctx.moveTo(points[0], points[1]);
  for (let i = 2; i < points.length; i += 2) ctx.lineTo(points[i], points[i + 1]);
  ctx.stroke();
}

function diamond(ctx, x, y, w, h) {
  ctx.beginPath();
  ctx.moveTo(x, y - h);
  ctx.lineTo(x + w, y);
  ctx.lineTo(x, y + h);
  ctx.lineTo(x - w, y);
  ctx.closePath();
  ctx.fill();
}

const GLYPHS = {
  // 종루의 검 타종: a small gold bell swings over the head instead of the stun stars.
  bell: ['#d9a441', (ctx, phase) => {
    ctx.rotate(Math.sin(phase / 160) * .35);
    ctx.fillStyle = '#1c1a22';
    ctx.beginPath();
    ctx.moveTo(-4, -5); ctx.quadraticCurveTo(-4.5, 1, -7, 4); ctx.lineTo(7, 4); ctx.quadraticCurveTo(4.5, 1, 4, -5);
    ctx.quadraticCurveTo(0, -8, -4, -5); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#d9a441';
    ctx.beginPath(); ctx.arc(0, 5.5, 1.6, 0, TAU); ctx.fill();
  }],
  stun: ['#fff1a0', (ctx, phase) => {
    for (let i = 0; i < 3; i++) {
      const a = phase / 240 + i * TAU / 3;
      const x = Math.cos(a) * 8, y = Math.sin(a) * 3;
      diamond(ctx, x, y, 3, 4);
      diamond(ctx, x, y, 4, 1.4);
    }
  }],
  confusion: ['#c77dff', (ctx, phase) => {
    // A flattened two-arm vortex spins over the head like the stun orbit, with small curls circling it.
    const spin = phase / 170;
    for (let arm = 0; arm < 2; arm++) {
      ctx.strokeStyle = arm ? '#e7c2ff' : '#a54dff';
      ctx.beginPath();
      for (let i = 0; i <= 16; i++) {
        const a = spin + arm * Math.PI + i * .42, radius = .8 + i * .58;
        const x = Math.cos(a) * radius, y = Math.sin(a) * radius * .42;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
    ctx.lineWidth = 1.5;
    for (let i = 0; i < 3; i++) {
      const a = -phase / 260 + i * TAU / 3;
      const x = Math.cos(a) * 12, y = Math.sin(a) * 4;
      ctx.strokeStyle = Math.sin(a) < 0 ? '#8a45d6' : '#dcaaff';
      ctx.beginPath();
      ctx.arc(x, y, 2.4, spin * 2 + i, spin * 2 + i + TAU * .75);
      ctx.stroke();
    }
  }],
  fear: ['#f782ab', (ctx, phase) => {
    const shake = Math.sin(phase / 130) * 1.8;
    line(ctx, -8 + shake, 3, -5 + shake, -3, -2 + shake, 3);
    line(ctx, -3, 3, 0, -5, 3, 3);
    line(ctx, 2 - shake, 3, 5 - shake, -3, 8 - shake, 3);
  }],
  silence: ['#d3daf2', ctx => {
    line(ctx, -6, -2, -3, -2, 1, -5, 1, 5, -3, 2, -6, 2, -6, -2);
    line(ctx, 3, -2, 8, 3);
    line(ctx, 8, -2, 3, 3);
  }],
  redirect: ['#a6f6bf', ctx => {
    line(ctx, -6, 3, 1, 3, 5, -1, 5, -5);
    line(ctx, 1, -2, 5, -6, 9, -2);
    line(ctx, -6, -4, -6, 0);
    line(ctx, -8, -2, -4, -2);
  }],
  slow: ['#ffd34d', (ctx, phase) => {
    const y = Math.sin(phase / 210) * 1.6;
    for (let i = -1; i <= 1; i++) line(ctx, i * 6 - 2.5, y - 2, i * 6, y + 2, i * 6 + 2.5, y - 2);
  }],
  root: ['#bde27d', ctx => {
    line(ctx, -8, 4, -5, -1, 0, 2, 5, -2, 8, 3);
    line(ctx, -5, -1, -7, -5);
    line(ctx, 0, 2, 0, -5, 3, -7);
    line(ctx, 5, -2, 7, -6);
  }],
  frozen: ['#dbf5ff', ctx => {
    diamond(ctx, 0, -1, 3.5, 7);
    diamond(ctx, -6, 2, 2.5, 4);
    diamond(ctx, 6, 1, 2.5, 5);
  }],
  exhaust: ['#b8a5e2', (ctx, phase) => {
    const image = exhaustImage();
    if (image?.complete && image.naturalWidth) {
      const {frames, duration} = effectArt.exhaustStatusFeet;
      const frame = Math.floor((phase % duration) / (duration / frames));
      ctx.shadowBlur = 0;
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(image, frame * 32, 0, 32, 24, -16, -11, 32, 24);
      return;
    }
    line(ctx, -7, -4, -7, 1, -3, 4, 0, 1, 3, 4, 7, 1, 7, -4);
    line(ctx, -3, 5, 0, 2, 3, 5);
  }],
  shrink: ['#77e0c4', ctx => {
    line(ctx, -8, -4, -4, 0, -8, 4);
    line(ctx, 8, -4, 4, 0, 8, 4);
    diamond(ctx, 0, 0, 1.4, 1.4);
  }],
  overheat: ['#ffd281', (ctx, phase) => {
    const rise = Math.sin(phase / 160) * 2;
    diamond(ctx, 0, -rise, 3, 7);
    line(ctx, -8, -1, -5, 3);
    line(ctx, 8, -4, 5, 1);
  }],
  bleed: ['#ff667e', (ctx, phase) => {
    const y = phase ? (phase / 720 % 1) * 5 : 2;
    diamond(ctx, -3, y, 2.5, 4.5);
    diamond(ctx, 4, y - 4, 1.8, 3);
  }],
  poison: ['#d7a0ff', (ctx, phase) => {
    for (let i = 0; i < 2; i++) {
      const y = 4 - (phase ? (phase / 920 + .5 * i) % 1 : .25 + i * .5) * 12;
      ctx.beginPath(); ctx.arc(i === 0 ? -3 : 3, y, i === 0 ? 3 : 2, 0, TAU); ctx.stroke();
    }
  }],
  shock: ['#83eaff', ctx => {
    line(ctx, 1, -7, -4, 0, 3, -1, -1, 6);
  }],
  vulnerable: ['#ffd88a', (ctx, phase) => {
    const bob = Math.sin(phase / 180) * 1.2;
    ctx.beginPath();
    ctx.moveTo(-6, -4 + bob); ctx.lineTo(6, -4 + bob); ctx.lineTo(0, 5 + bob); ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#071018'; ctx.lineWidth = 1.5;
    line(ctx, -1, -4 + bob, 1, -1 + bob, -1, 1 + bob);
  }],
};

const HEAD = ['bell', 'stun', 'confusion', 'fear', 'silence', 'redirect', 'vulnerable'];
// slow, root and frozen are drawn on the ground (root and frozen also on the body), not as glyphs.
const FEET = ['exhaust', 'shrink'];
const LEFT = ['overheat', 'poison'];
const RIGHT = ['shock'];

// 화상 불꽃: 벡터 곡선 대신 외곽선이 있는 도트 프레임을 한 번 구워 두고, 반지름에 맞춘 정수 배율·스텝 애니메이션으로 찍는다.
const FLAME_STEP_MS = 110;
const FLAME_PALETTE = {'1':'#4a0f18', '2':'#ec512b', '3':'#ff9b39', '4':'#ffe1a1'};
const SMALL_FLAME_FRAMES = [
  ['...2...', '..121..', '..1321.', '.12331.', '.124321', '1234421', '1234321', '.12321.', '..111..'],
  ['..2..3.', '.121...', '.1321..', '.12321.', '1234321', '1244321', '1234321', '.12321.', '..111..'],
  ['.3..2..', '...121.', '..1231.', '.12321.', '1234321', '1234421', '1234321', '.12321.', '..111..'],
  ['.......', '..2.2..', '.12121.', '.13331.', '1234321', '1244421', '1234321', '.12321.', '..111..'],
];
const MEDIUM_FLAME_FRAMES = [
  ['....2.....', '...121..3.', '...131....', '..12321...', '..12321.2.', '.123432121', '.123433221', '1234443321', '1234444321', '1234443321', '.12344321.', '..123321..', '...1111...'],
  ['...2......', '..121.....', '..1321..2.', '.12331.121', '.123421231', '1234432321', '1234443321', '1234444321', '1234444321', '1234443321', '.12344321.', '..123321..', '...1111...'],
  ['.....2....', '.3..121...', '....131...', '...12321..', '.2.12321..', '121234321.', '122334321.', '1233444321', '1234444321', '1233444321', '.12344321.', '..123321..', '...1111...'],
  ['......2...', '.....121..', '.2..1231..', '121.13321.', '132124321.', '1232344321', '1233444321', '1234444321', '1234444321', '1233444321', '.12344321.', '..123321..', '...1111...'],
];
const LARGE_FLAME_FRAMES = [
  ['......2......', '.....121...3.', '.....1321....', '..2..1331....', '.121.12321.2.', '.132123432121', '1233234433221', '1234344443321', '1234444444321', '1234444444321', '1234444443321', '1233444443221', '.12344443221.', '..123443321..', '...1233321...', '....11111....'],
  ['.....2.......', '....121......', '....1321..2..', '...12331.121.', '.3.123421231.', '..1234432321.', '.12344433321.', '1234444433221', '1234444443321', '1234444444321', '1234444443321', '1233444443221', '.12344443221.', '..123443321..', '...1233321...', '....11111....'],
  ['.......2.....', '.3....121....', '.....1231....', '....13321..2.', '.2.12321..121', '121234321231.', '1223344323321', '1233444434321', '1234444444321', '1234444444321', '1233444444321', '1223444443321', '.12234444321.', '..123344321..', '...1233321...', '....11111....'],
  ['....2...2....', '...121.121...', '...1321231...', '..123323321..', '.12343334321.', '.12344444321.', '1234444444321', '1234444444321', '1234444444321', '1234444444321', '1234444444321', '1233444443321', '.12344444321.', '..123444321..', '...1233321...', '....11111....'],
];
const EMBER_COLORS = ['#ffe1a1', '#ff9b39', '#ec512b', '#553333'];
let flameSprites = null;

function bakeFlameFrames(frames) {
  const width = Math.max(...frames.map(rows => Math.max(...rows.map(row => row.length))));
  return frames.map(rows => {
    const canvas = document.createElement('canvas');
    canvas.width = width; canvas.height = rows.length;
    const g = canvas.getContext('2d');
    for (let y = 0; y < rows.length; y++) {
      for (let x = 0; x < rows[y].length; x++) {
        const color = FLAME_PALETTE[rows[y][x]];
        if (!color) continue;
        g.fillStyle = color;
        g.fillRect(x, y, 1, 1);
      }
    }
    return canvas;
  });
}

function flameSet() {
  if (!flameSprites) flameSprites = {
    small: bakeFlameFrames(SMALL_FLAME_FRAMES),
    medium: bakeFlameFrames(MEDIUM_FLAME_FRAMES),
    large: bakeFlameFrames(LARGE_FLAME_FRAMES),
  };
  return flameSprites;
}

function resolveFlameSpec(r, heightRatio, minPixelSize = 2) {
  const targetH = r * heightRatio;
  const sets = flameSet();
  const frames = targetH >= 34 ? sets.large : targetH >= 20 ? sets.medium : sets.small;
  const pixelSize = Math.max(minPixelSize, Math.min(4, Math.round(targetH / frames[0].height)));
  return {frames, pixelSize};
}

const flameFrame = (time, offset, reduced) => reduced ? 0 : (Math.floor(time / FLAME_STEP_MS) + offset) % 4;

// 불꽃은 (x, y) 바닥 가운데에서 위로 선다.
function drawPixelFlame(ctx, x, y, canvas, pixelSize, flip) {
  const w = canvas.width * pixelSize, h = canvas.height * pixelSize;
  const left = Math.round((x - w / 2) / pixelSize) * pixelSize;
  const top = Math.round((y - h) / pixelSize) * pixelSize;
  const smoothing = ctx.imageSmoothingEnabled;
  ctx.imageSmoothingEnabled = false;
  if (flip) {
    ctx.save();
    ctx.translate(left + w, top);
    ctx.scale(-1, 1);
    ctx.drawImage(canvas, 0, 0, w, h);
    ctx.restore();
  } else {
    ctx.drawImage(canvas, left, top, w, h);
  }
  ctx.imageSmoothingEnabled = smoothing;
}

function drawPixelEmber(ctx, x, y, progress, seed, size) {
  const step = Math.floor(progress * 6) / 6;
  const sway = Math.round(Math.sin(step * TAU + seed)) * size;
  ctx.fillStyle = EMBER_COLORS[progress < .3 ? 0 : progress < .65 ? 1 : progress < .85 ? 2 : 3];
  ctx.fillRect(Math.round((x + sway) / size) * size, Math.round((y - step * 10 * size) / size) * size, size, size);
}

// 플레이어 화상: 얼굴(투구 중앙)만 비우고 가슴·망토·어깨 범위 안에서 불꽃이 꺼질 때마다 무작위 위치·크기로 다시 붙는다.
export function drawBodyFlames(ctx, radius, time, reduced) {
  const count = reduced ? 2 : 4;
  const period = 1650;
  ctx.save();
  for (let i = 0; i < count; i++) {
    const clock = reduced ? .35 : time / period + i / count;
    const cycle = Math.floor(clock), cycleT = clock - cycle;
    if (!reduced && cycleT >= .78) continue;
    const rand = offset => {
      const value = Math.sin((i + 1) * 19.19 + cycle * 12.9898 + offset * 78.233) * 43758.5453;
      return value - Math.floor(value);
    };
    const x = radius * (-.72 + rand(1) * 1.44);
    // 투구·얼굴(상단 중앙)만 피하고 가슴 중앙·어깨·망토 끝까지 허용
    const minY = Math.abs(x) < radius * .42 ? .05 : -.22;
    const y = radius * (minY + rand(2) * (.96 - minY));
    const ratio = .3 + rand(3) * .38;
    const edgeScale = !reduced && (cycleT < .1 || cycleT > .68) ? .65 : 1;
    const {frames, pixelSize} = resolveFlameSpec(radius, ratio * edgeScale, 1);
    drawPixelFlame(ctx, x, y, frames[flameFrame(time, i, reduced)], pixelSize, rand(4) < .5);
    const emberSize = Math.max(1, pixelSize);
    const age = reduced ? .35 : (time / 780 + rand(5)) % 1;
    drawPixelEmber(ctx, x + (rand(6) - .5) * emberSize * 4, y - frames[0].height * pixelSize * .75, age, i * 1.7 + cycle, emberSize);
  }
  ctx.restore();
}

function drawEnemyBurnFlames(ctx, radius, time, reduced, enemyId) {
  const id = String(enemyId);
  let seed = 0;
  for (let i = 0; i < id.length; i++) seed = (seed * 31 + id.charCodeAt(i)) >>> 0;
  seed = Math.imul(seed, 0x9e3779b1) >>> 0;

  const count = reduced ? 1 : 3;
  const period = 2200 + seed % 301;
  const seedPhase = (seed % 1000) / 1000;
  const zone = 1.6 * radius / count;
  ctx.save();
  for (let i = 0; i < count; i++) {
    const slotSeed = (seed + i * 0x9e3779b1) >>> 0;
    // 같은 주기를 1/3씩 어긋나게 해 한 번에 최대 하나만 꺼진다.
    const clock = reduced ? .4 : time / period + seedPhase + i / count;
    const cycle = Math.floor(clock), cycleT = clock - cycle;
    if (cycleT >= .75) continue;
    // 한 번 켜진 불꽃은 꺼질 때까지 자리를 유지한다.
    const rand = offset => {
      const value = Math.sin(slotSeed * .0137 + cycle * 12.9898 + offset) * 43758.5453;
      return value - Math.floor(value);
    };
    const x = -.8 * radius + zone * (i + .08 + rand(1) * .84);
    const y = radius * (reduced ? .1 + rand(2) * .65 : -.55 + rand(2) * 1.25);
    const small = !reduced && rand(4) < .45;
    const ratio = (small ? .4 : .8) + rand(5) * .15;
    const edgeScale = cycleT < .08 || cycleT > .65 ? .6 : 1;
    const {frames, pixelSize} = resolveFlameSpec(radius, ratio * edgeScale, 1);
    drawPixelFlame(ctx, x, y, frames[flameFrame(time, i, reduced)], pixelSize, rand(3) < .5);
  }
  ctx.restore();
}

// Fixed jagged outline so an ice patch doesn't wobble frame to frame.
const ICE_EDGE = [1, .82, .97, .74, 1.04, .86, .95, .7, 1.02, .8, .93, .78];

function patch(ctx, rx, ry, edge, fill, stroke) {
  ctx.beginPath();
  for (let i = 0; i < edge.length; i++) {
    const a = i * TAU / edge.length, k = edge[i];
    const x = Math.cos(a) * rx * k, y = Math.sin(a) * ry * k;
    if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
  }
  ctx.closePath();
  ctx.fillStyle = fill; ctx.fill();
  if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = 1.5; ctx.stroke(); }
}

function statusFlags(effects, now, {fieldSlow, ignoreSlow}) {
  const has = kind => effects?.[kind] > now;
  const frozen = has('frozen'), root = has('root') && !frozen;
  const slow = !frozen && !root && !ignoreSlow && (has('slow') || !!fieldSlow);
  return {slow, root, frozen};
}

export function drawGroundStatus(ctx, effects, now, time, reduced, {feet, radius, fieldSlow, ignoreSlow}) {
  if (!effects && !fieldSlow) return;
  const {slow, root, frozen} = statusFlags(effects, now, {fieldSlow, ignoreSlow});
  if (!slow && !root && !frozen) return;
  const rx = radius * (frozen ? 1.25 : 1.1), ry = rx * .36;
  ctx.save();
  ctx.translate(0, feet);
  if (frozen) {
    patch(ctx, rx, ry, ICE_EDGE, 'rgba(170,225,255,.5)', '#e6fbff');
    ctx.strokeStyle = 'rgba(255,255,255,.8)'; ctx.lineWidth = 1;
    line(ctx, -rx * .5, -ry * .1, -rx * .2, ry * .25, rx * .05, ry * .05);
    line(ctx, rx * .25, -ry * .35, rx * .45, ry * .1);
  } else if (slow) {
    const drag = reduced ? .65 : .62 + .12 * Math.sin(time / 480);
    ctx.scale(drag, 1);
    patch(ctx, rx, ry, ICE_EDGE, 'rgba(58,76,94,.36)', '#75899f88');
    ctx.strokeStyle = '#9eb0beaa'; ctx.lineWidth = 1.5;
    line(ctx, -rx * .94, -ry * .14, -rx * .34, -ry * .2);
    line(ctx, rx * .13, ry * .19, rx * .8, ry * .22);
  } else {
    patch(ctx, rx, ry, ICE_EDGE.map(k => .9 + (k - .85) * .5), 'rgba(58,44,30,.45)', '#5c7d32');
    ctx.fillStyle = '#7a9a45';
    for (let i = 0; i < 6; i++) { const a = i * TAU / 6 + .4; ctx.fillRect(Math.round(Math.cos(a) * rx * .75) - 1, Math.round(Math.sin(a) * ry * .75) - 1, 3, 2); }
  }
  ctx.restore();
}

function rootFront(ctx, phase, radius, feet) {
  const rx = radius * 1.1, ry = rx * .36, sway = Math.sin(phase / 500) * 1.5;
  const vines = [[-.8, .3, -.15, .9], [-.35, .85, .3, 1.1], [.4, .8, -.25, 1], [.85, .25, .1, .75]];
  vines.forEach(([fx, fy, toward, rise], i) => {
    const x0 = fx * rx, y0 = feet + fy * ry, top = feet - radius * rise;
    const cx = x0 * .2 + (i % 2 ? 1 : -1) * radius * .55 + sway, x1 = toward * radius + sway * .5;
    for (const [w, color] of [[4, '#24361a'], [2.2, '#79a843']]) {
      ctx.strokeStyle = color; ctx.lineWidth = w;
      ctx.beginPath(); ctx.moveTo(x0, y0); ctx.quadraticCurveTo(cx, (y0 + top) / 2, x1, top); ctx.stroke();
    }
    ctx.fillStyle = '#a6d462';
    const lx = (x0 + 2 * cx + x1) / 4, ly = (y0 + top) / 2;
    diamond(ctx, lx + (i % 2 ? 3 : -3), ly, 2.5, 2);
  });
}

function frozenFront(ctx, phase, radius, feet) {
  const shards = [[-.85, .7, 1.0], [-.45, .95, 1.45], [0, 1, 1.15], [.45, .95, 1.5], [.85, .7, .95]];
  // One block of ice: a shell runs from pillar tip to pillar tip with shallow notches between them.
  const tip = ([fx, fy, h]) => [fx * radius, feet + fy * radius * .3 - radius * h];
  ctx.beginPath();
  ctx.moveTo(-radius * 1.12, feet + radius * .2);
  ctx.lineTo(-radius * 1.05, feet - radius * .55);
  shards.forEach((shard, i) => {
    const [x, y] = tip(shard);
    ctx.lineTo(x, y);
    const next = shards[i + 1];
    if (next) {
      const [nx, ny] = tip(next);
      ctx.lineTo((x + nx) / 2, Math.max(y, ny) + radius * .28);
    }
  });
  ctx.lineTo(radius * 1.05, feet - radius * .5);
  ctx.lineTo(radius * 1.12, feet + radius * .2);
  ctx.quadraticCurveTo(0, feet + radius * .55, -radius * 1.12, feet + radius * .2);
  ctx.closePath();
  ctx.fillStyle = 'rgba(160,220,255,.34)'; ctx.fill();
  ctx.strokeStyle = '#d9f6ff'; ctx.lineWidth = 1.5; ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,.45)'; ctx.lineWidth = 1;
  line(ctx, -radius * .95, feet - radius * .1, -radius * .3, feet + radius * .05, radius * .4, feet - radius * .02, radius * .95, feet - radius * .15);
  shards.forEach(([fx, fy, h]) => {
    const x = fx * radius, y = feet + fy * radius * .3, top = y - radius * h, w = radius * .22;
    ctx.beginPath(); ctx.moveTo(x - w, y); ctx.lineTo(x - w * .6, top + w); ctx.lineTo(x, top); ctx.lineTo(x + w * .7, top + w * 1.2); ctx.lineTo(x + w, y); ctx.closePath();
    ctx.fillStyle = 'rgba(200,240,255,.4)'; ctx.fill();
    ctx.strokeStyle = 'rgba(240,252,255,.75)'; ctx.lineWidth = 1; ctx.stroke();
  });
  const glint = (phase / 900) % 1;
  ctx.save(); ctx.globalAlpha *= Math.sin(glint * Math.PI);
  ctx.fillStyle = '#ffffff'; ctx.fillRect(Math.round(-radius * .45) , Math.round(feet - radius * (.4 + glint)), 2, 2);
  ctx.restore();
}

export function drawDebuffEffects(ctx, effects, now, time, reduced, {top, feet, side, fieldSlow, ignoreSlow, vulnerable, enemyId, burnRadius}) {
  if (!effects && !fieldSlow && !vulnerable) return;
  const has = kind => effects?.[kind] > now;
  const active = kind => {
    if (kind === 'stun') return has('stun') && !has('bell') && !(has('root') && effects.root >= effects.stun);
    if (kind === 'slow') return !ignoreSlow && (has(kind) || fieldSlow);
    if (kind === 'vulnerable') return vulnerable || has(kind);
    return has(kind);
  };
  const phase = reduced ? 0 : time;
  const row = (group, x, y, dx, dy) => {
    const shown = group.filter(active);
    for (let i = 0; i < shown.length; i++) {
      const slot = i - (shown.length - 1) / 2;
      const [color, paint] = GLYPHS[shown[i]];
      ctx.save();
      ctx.translate(x + slot * dx, y + slot * dy);
      ctx.fillStyle = ctx.strokeStyle = color;
      paint(ctx, phase);
      ctx.restore();
    }
  };
  ctx.save();
  ctx.lineCap = ctx.lineJoin = 'round';
  ctx.lineWidth = 2;
  ctx.shadowColor = '#111821';
  ctx.shadowBlur = 3;
  row(HEAD, 0, top, 22, 0);
  row(FEET, 0, feet, 20, 0);
  const radius = Math.max(10, (side || 24) - 8);
  const body = statusFlags(effects, now, {fieldSlow, ignoreSlow});
  ctx.shadowBlur = 0;
  if (body.frozen) frozenFront(ctx, phase, radius, feet);
  else if (body.root) rootFront(ctx, phase, radius, feet);
  if (has('burn') && !has('overheat')) {
    if (enemyId == null) drawBodyFlames(ctx, radius, time, reduced);
    else drawEnemyBurnFlames(ctx, burnRadius, time, reduced, enemyId);
  }
  if (has('bleed')) {
    const alpha = ctx.globalAlpha;
    for (let i = 0; i < 4; i++) {
      const age = reduced ? .35 + (i % 2) * .25 : (time / 650 + i * .23) % 1;
      const direction = i < 2 ? -1 : 1;
      ctx.fillStyle = i % 2 ? '#ff6e79' : '#d63852';
      ctx.globalAlpha = alpha * Math.sin(age * Math.PI);
      diamond(ctx, direction * radius * (.48 + age * .65), feet - radius * (.72 + i * .15 - age * age), 2, 2.8);
    }
    ctx.globalAlpha = alpha;
  }
  row(LEFT, -side, 0, 0, 16);
  row(RIGHT, side, 0, 0, 16);
  ctx.restore();
}
