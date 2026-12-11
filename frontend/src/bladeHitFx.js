const TAU = Math.PI * 2;
const DEFAULT_HIT = {fill: '#fafafa', stroke: '#343434'};
// Paler than the bell sword's gold so a critical still stands out on that sword.
const CRITICAL_HIT = {fill: '#fff04a', stroke: '#7a3e00'};
const TOLL_WAVES = [{delay: 0, from: 12, to: 36, width: 4}, {delay: .22, from: 8, to: 25, width: 3}];
const TOLL_ARCS = [{at: 0, span: .9}, {at: TAU * .36, span: .55}, {at: TAU * .64, span: .55}];

function drawToll(ctx, toll, progress, reduced) {
  const alpha = ctx.globalAlpha;
  ctx.lineCap = 'butt';
  for (const wave of reduced ? TOLL_WAVES.slice(0, 1) : TOLL_WAVES) {
    const age = reduced ? .6 : (progress - wave.delay) / (1 - wave.delay);
    if (age <= 0) continue;
    const radius = wave.from + (wave.to - wave.from) * (1 - (1 - age) ** 2);
    ctx.globalAlpha = alpha * (reduced ? 1 : Math.min(1, (1 - age) * 2));
    for (const arc of TOLL_ARCS) {
      for (const [color, width] of [[toll.shade, wave.width + 3], [toll.color, wave.width]]) {
        ctx.strokeStyle = color;
        ctx.lineWidth = width;
        ctx.beginPath();
        ctx.arc(0, 0, radius, arc.at - arc.span / 2, arc.at + arc.span / 2);
        ctx.stroke();
      }
    }
  }
  ctx.globalAlpha = alpha;
}


const PRISM_SHARDS = ['#ff5a7a', '#ffd24a', '#5ee39a', '#5cc8ff', '#b07bff'];
function star(ctx, x, y, r) {
  ctx.beginPath();
  ctx.moveTo(x, y - r); ctx.lineTo(x + r * .25, y - r * .25); ctx.lineTo(x + r, y); ctx.lineTo(x + r * .25, y + r * .25);
  ctx.lineTo(x, y + r); ctx.lineTo(x - r * .25, y + r * .25); ctx.lineTo(x - r, y); ctx.lineTo(x - r * .25, y - r * .25);
  ctx.closePath(); ctx.fill();
}
// Skin-only hit shapes (docs/SKIN_DESIGN.md). Each reads at a glance and is gone within the flash.
const HIT_SHAPES = {
  slash(ctx, hit, progress, reduced) {
    ctx.save(); ctx.rotate(-.6);
    ctx.fillStyle = hit.fill; ctx.strokeStyle = hit.stroke; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(-26, 0); ctx.lineTo(0, -4); ctx.lineTo(26, 0); ctx.lineTo(0, 4); ctx.closePath();
    ctx.stroke(); ctx.fill(); ctx.restore();
    const d = reduced ? 14 : 8 + 22 * progress;
    ctx.fillStyle = hit.accent;
    for (let i = 0; i < 3; i++) {
      const a = -.9 + i * .9;
      ctx.save(); ctx.translate(Math.cos(a) * d, Math.sin(a) * d); ctx.rotate(a + progress * 3);
      ctx.beginPath(); ctx.ellipse(0, 0, 6, 3, 0, 0, TAU); ctx.fill(); ctx.restore();
    }
  },
  crescent(ctx, hit, progress, reduced) {
    ctx.lineCap = 'round';
    ctx.strokeStyle = hit.stroke; ctx.lineWidth = 7;
    ctx.beginPath(); ctx.arc(-6, 0, 16, -1.2, 1.2); ctx.stroke();
    ctx.strokeStyle = hit.fill; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.arc(-6, 0, 16, -1.2, 1.2); ctx.stroke();
    const twinkle = reduced ? 1 : .6 + .4 * Math.sin(progress * Math.PI);
    ctx.fillStyle = hit.accent; star(ctx, 14, -12, 7 * twinkle);
  },
  shards(ctx, hit, progress, reduced, seed) {
    const base = Math.floor(seed / 7) % PRISM_SHARDS.length, d = reduced ? 12 : 6 + 24 * progress;
    ctx.strokeStyle = hit.stroke; ctx.lineWidth = 2;
    for (let i = 0; i < 3; i++) {
      const a = -1 + i, color = PRISM_SHARDS[(base + i) % PRISM_SHARDS.length];
      ctx.save(); ctx.translate(Math.cos(a) * d, Math.sin(a) * d); ctx.rotate(a + progress * 4);
      ctx.fillStyle = color;
      ctx.beginPath(); ctx.moveTo(8, 0); ctx.lineTo(-5, -6); ctx.lineTo(-5, 6); ctx.closePath();
      ctx.stroke(); ctx.fill(); ctx.restore();
    }
  },
  crack(ctx, hit, progress, reduced) {
    ctx.fillStyle = hit.fill; ctx.strokeStyle = hit.stroke; ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-18, 0); ctx.lineTo(-3, -3); ctx.lineTo(0, -9); ctx.lineTo(3, -3);
    ctx.lineTo(18, 0); ctx.lineTo(3, 3); ctx.lineTo(0, 9); ctx.lineTo(-3, 3);
    ctx.closePath(); ctx.stroke(); ctx.fill();
    const grow = reduced ? 1 : Math.min(1, progress * 2.5);
    ctx.strokeStyle = hit.accent; ctx.lineWidth = 2; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(2, -2); ctx.lineTo(10 * grow, -8 * grow); ctx.lineTo(18 * grow, -7 * grow); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(2, 2); ctx.lineTo(9 * grow, 9 * grow); ctx.lineTo(13 * grow, 17 * grow); ctx.stroke();
  },
  shield(ctx, hit) {
    ctx.fillStyle = hit.fill; ctx.strokeStyle = hit.stroke; ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-11, -11); ctx.lineTo(11, -11); ctx.lineTo(11, 0); ctx.quadraticCurveTo(11, 9, 0, 14);
    ctx.quadraticCurveTo(-11, 9, -11, 0); ctx.closePath(); ctx.stroke(); ctx.fill();
    ctx.fillStyle = hit.accent; ctx.fillRect(-1.5, -8, 3, 16); ctx.fillRect(-6, -3, 12, 3);
  },
};

// The context is centred on the contact point and +x follows the blade's push.
export function drawBladeHitFlash(ctx, {hit, critical, progress, reduced, seed = 0}) {
  const look = critical ? CRITICAL_HIT : hit || DEFAULT_HIT;
  ctx.save();
  if (!critical && hit?.shape && HIT_SHAPES[hit.shape]) {
    HIT_SHAPES[hit.shape](ctx, hit, progress, reduced, seed);
    ctx.restore();
    return;
  }
  if (hit?.toll) drawToll(ctx, hit.toll, progress, reduced);
  ctx.fillStyle = look.fill;
  ctx.strokeStyle = look.stroke;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(-20, 0); ctx.lineTo(-4, -3); ctx.lineTo(0, -10); ctx.lineTo(4, -3);
  ctx.lineTo(20, 0); ctx.lineTo(4, 3); ctx.lineTo(0, 10); ctx.lineTo(-4, 3);
  ctx.closePath(); ctx.stroke(); ctx.fill();
  ctx.restore();
}
