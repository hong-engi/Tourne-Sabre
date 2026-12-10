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

// The context is centred on the contact point and +x follows the blade's push.
export function drawBladeHitFlash(ctx, {hit, critical, progress, reduced}) {
  const look = critical ? CRITICAL_HIT : hit || DEFAULT_HIT;
  ctx.save();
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
