const TAU = Math.PI * 2;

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
  stun: ['#fff1a0', (ctx, phase) => {
    for (let i = 0; i < 3; i++) {
      const a = phase / 240 + i * TAU / 3;
      const x = Math.cos(a) * 8, y = Math.sin(a) * 3;
      diamond(ctx, x, y, 3, 4);
      diamond(ctx, x, y, 4, 1.4);
    }
  }],
  confusion: ['#d79aff', (ctx, phase) => {
    ctx.rotate(phase / 480);
    ctx.beginPath();
    for (let i = 0; i <= 20; i++) {
      const a = i * .31, radius = 1.2 + i * .28;
      const x = Math.cos(a) * radius, y = Math.sin(a) * radius;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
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
  slow: ['#9ae1ff', (ctx, phase) => {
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
  exhaust: ['#b8a5e2', ctx => {
    line(ctx, -7, -4, -7, 1, -3, 4, 0, 1, 3, 4, 7, 1, 7, -4);
    line(ctx, -3, 5, 0, 2, 3, 5);
  }],
  shrink: ['#77e0c4', ctx => {
    line(ctx, -8, -4, -4, 0, -8, 4);
    line(ctx, 8, -4, 4, 0, 8, 4);
    diamond(ctx, 0, 0, 1.4, 1.4);
  }],
  burn: ['#ffae68', (ctx, phase) => {
    for (let i = 0; i < 3; i++) {
      const age = phase ? (phase / 760 + i / 3) % 1 : i / 3;
      diamond(ctx, (i - 1) * 5, 5 - age * 15, 1.8, 3.3 - age);
    }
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
  stagger: ['#dbe8f8', ctx => {
    line(ctx, -5, 0, -2, -3);
    line(ctx, -1, 4, 4, -1);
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

const HEAD = ['stun', 'confusion', 'fear', 'silence', 'redirect', 'vulnerable'];
const FEET = ['root', 'frozen', 'slow', 'exhaust', 'shrink'];
const LEFT = ['burn', 'overheat', 'bleed', 'poison'];
const RIGHT = ['shock', 'stagger'];

export function drawDebuffEffects(ctx, effects, now, time, reduced, {top, feet, side, fieldSlow, ignoreSlow, vulnerable}) {
  if (!effects && !fieldSlow && !vulnerable) return;
  const has = kind => effects?.[kind] > now;
  const active = kind => {
    if (kind === 'stun') return has('stun') && !(has('root') && effects.root >= effects.stun);
    if (kind === 'stagger') return has('stagger') && !has('stun') && !has('root') && !has('frozen');
    if (kind === 'slow') return !ignoreSlow && (has(kind) || fieldSlow);
    if (kind === 'burn') return has(kind) && !has('overheat');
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
  row(LEFT, -side, 0, 0, 16);
  row(RIGHT, side, 0, 0, 16);
  ctx.restore();
}
