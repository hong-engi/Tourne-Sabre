// High-resolution procedural explosion effects without circular outline rings or primitive circles.
const TAU = Math.PI * 2;

function clamp(v, lo = 0, hi = 1) {
  return v < lo ? lo : v > hi ? hi : v;
}

function easeOutCubic(t) {
  const u = 1 - clamp(t);
  return 1 - u * u * u;
}

function easeOutQuad(t) {
  const u = 1 - clamp(t);
  return 1 - u * u;
}

function toNumericSeed(seed) {
  if (typeof seed === 'number') return Number.isFinite(seed) ? seed : 0;
  if (typeof seed === 'string') {
    let h = 0;
    for (let i = 0; i < seed.length; i++) {
      h = (h * 31 + seed.charCodeAt(i)) | 0;
    }
    return h;
  }
  return 0;
}

function hash(seed, idx) {
  const n = Math.sin(toNumericSeed(seed) * 12.9898 + idx * 78.233) * 43758.5453;
  return n - Math.floor(n);
}

function drawRadialGlow(ctx, x, y, r, innerColor, midColor, outerColor) {
  if (!Number.isFinite(x) || !Number.isFinite(y) || !Number.isFinite(r) || r <= 1) return;
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, innerColor);
  if (midColor) g.addColorStop(0.45, midColor);
  g.addColorStop(1, outerColor);
  ctx.fillStyle = g;
  ctx.fillRect(x - r, y - r, r * 2, r * 2);
}

// Irregular jagged blast silhouette (no primitive circle)
function drawJaggedBurst(ctx, x, y, baseR, spikes, rot, seed, fill, jitter = 0.35) {
  if (baseR <= 1) return;
  ctx.beginPath();
  const total = spikes * 2;
  for (let i = 0; i < total; i++) {
    const a = rot + (i * Math.PI) / spikes;
    const isPeak = i % 2 === 0;
    const n = hash(seed, i + 17);
    const rad = isPeak
      ? baseR * (0.82 + n * jitter)
      : baseR * (0.36 + n * (jitter * 0.6));
    const px = x + Math.cos(a) * rad;
    const py = y + Math.sin(a) * rad;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  if (fill) {
    ctx.fillStyle = fill;
    ctx.fill();
  }
}

function drawStarburst(ctx, x, y, outerR, innerR, points, rot, fill, stroke, lineWidth) {
  if (outerR <= 1) return;
  ctx.beginPath();
  const total = points * 2;
  for (let i = 0; i < total; i++) {
    const a = rot + (i * Math.PI) / points;
    const rad = i % 2 === 0 ? outerR : innerR;
    const px = x + Math.cos(a) * rad;
    const py = y + Math.sin(a) * rad;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  if (fill) {
    ctx.fillStyle = fill;
    ctx.fill();
  }
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = lineWidth || 2;
    ctx.stroke();
  }
}

function drawSparks(ctx, x, y, r, t, seed, count, color, coreColor, lenScale, widthScale, reduced) {
  if (reduced || t >= 0.94) return;
  const fade = clamp(1 - t / 0.94);
  const spread = easeOutCubic(t);
  ctx.save();
  ctx.lineCap = 'round';
  for (let i = 0; i < count; i++) {
    const a = hash(seed, i * 3 + 1) * TAU;
    const distMin = 0.18 + hash(seed, i * 3 + 2) * 0.42;
    const distMax = distMin + (0.32 + hash(seed, i * 3 + 3) * 0.38) * lenScale;
    const d0 = r * (distMin + (distMax - distMin) * spread * 0.55);
    const d1 = r * Math.min(1.1, distMin + (distMax - distMin) * spread);
    const x0 = x + Math.cos(a) * d0;
    const y0 = y + Math.sin(a) * d0;
    const x1 = x + Math.cos(a) * d1;
    const y1 = y + Math.sin(a) * d1;
    ctx.strokeStyle = color;
    ctx.lineWidth = Math.max(1.2, (widthScale || 2.5) * fade);
    ctx.globalAlpha = fade;
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.lineTo(x1, y1);
    ctx.stroke();
    if (coreColor && fade > 0.35) {
      ctx.strokeStyle = coreColor;
      ctx.lineWidth = Math.max(0.8, (widthScale || 2.5) * 0.45 * fade);
      ctx.beginPath();
      ctx.moveTo(x0, y0);
      ctx.lineTo((x0 + x1) * 0.5, (y0 + y1) * 0.5);
      ctx.stroke();
    }
  }
  ctx.restore();
}

function drawShards(ctx, x, y, r, t, seed, count, fill, stroke, reduced) {
  if (reduced || t >= 0.95) return;
  const fade = clamp(1 - t / 0.95);
  const spread = easeOutCubic(t);
  ctx.save();
  ctx.globalAlpha *= fade;
  for (let i = 0; i < count; i++) {
    const a = hash(seed, i * 5 + 11) * TAU;
    const dist = r * (0.18 + 0.84 * spread * (0.65 + 0.45 * hash(seed, i * 5 + 12)));
    const sz = Math.max(3, r * (0.045 + 0.045 * hash(seed, i * 5 + 13)) * (1 - t * 0.45));
    const rot = a + t * (hash(seed, i * 5 + 14) - 0.5) * 4;
    const px = x + Math.cos(a) * dist;
    const py = y + Math.sin(a) * dist;
    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(rot);
    ctx.beginPath();
    ctx.moveTo(sz, 0);
    ctx.lineTo(-sz * 0.55, sz * 0.5);
    ctx.lineTo(-sz * 0.8, -sz * 0.35);
    ctx.closePath();
    ctx.fillStyle = fill;
    ctx.fill();
    if (stroke) {
      ctx.strokeStyle = stroke;
      ctx.lineWidth = 1;
      ctx.stroke();
    }
    ctx.restore();
  }
  ctx.restore();
}

// Soft radial flame/smoke plumes with no hard edges or star shapes
function drawPlumes(ctx, x, y, r, t, seed, count, color, alphaMax, reduced) {
  if (reduced || t >= 0.95) return;
  const fade = clamp(1 - t / 0.95);
  const spread = easeOutQuad(t);
  for (let i = 0; i < count; i++) {
    const a = (i / count) * TAU + hash(seed, i + 40) * 0.45;
    const dist = r * (0.22 + 0.52 * hash(seed, i + 50)) * spread;
    const plumeR = r * (0.22 + 0.16 * hash(seed, i + 60)) * (0.65 + 0.45 * spread);
    const px = x + Math.cos(a) * dist;
    const py = y + Math.sin(a) * dist;
    drawRadialGlow(
      ctx,
      px,
      py,
      plumeR,
      `rgba(${color},${alphaMax * fade})`,
      `rgba(${color},${alphaMax * 0.45 * fade})`,
      `rgba(${color},0)`
    );
  }
}

const PALETTES = {
  bomber: {
    core: '255,248,200',
    mid: '255,152,64',
    outer: '220,68,36',
    smoke: '78,58,52',
    ring: '255,196,110',
  },
  fire: {
    core: '255,244,190',
    mid: '255,120,44',
    outer: '210,44,24',
    smoke: '72,42,36',
    ring: '255,160,82',
  },
  frost: {
    core: '235,252,255',
    mid: '115,215,255',
    outer: '56,142,235',
    smoke: '185,232,255',
    ring: '195,245,255',
  },
  toxic: {
    core: '232,255,190',
    mid: '132,232,78',
    outer: '54,158,64',
    smoke: '52,86,48',
    ring: '175,248,112',
  },
  rift: {
    core: '248,220,255',
    mid: '188,104,255',
    outer: '112,48,205',
    smoke: '62,40,94',
    ring: '220,165,255',
  },
};

function drawBomberStyleBlast(ctx, x, y, r, t, seed, reduced, palKey, opts) {
  const pal = PALETTES[palKey] || PALETTES.bomber;
  const fade = clamp(1 - t);
  const expand = easeOutCubic(Math.min(1, t / 0.42));
  const rad = r * (0.28 + 0.72 * expand);
  const isMega = opts && opts.mega;

  ctx.save();
  drawRadialGlow(
    ctx,
    x,
    y,
    rad,
    `rgba(${pal.core},${0.5 * fade})`,
    `rgba(${pal.mid},${0.28 * fade})`,
    `rgba(${pal.outer},0)`
  );

  // Jagged fire & smoke plumes instead of circular rings
  if (t > 0.1) {
    drawPlumes(ctx, x, y, rad, (t - 0.1) / 0.9, seed + 13, isMega || r >= 220 ? 11 : 7, pal.smoke, 0.28, reduced);
  }
  if (t < 0.72) {
    drawPlumes(ctx, x, y, rad * 0.9, t / 0.72, seed + 29, isMega || r >= 220 ? 10 : 6, pal.mid, 0.48, reduced);
  }

  // Optional capped-size pixel core sprite so bomber retains its signature center texture without excessive upscaling
  if (opts && opts.paintSprite) {
    const maxSpriteSize = Math.min(r * 2.1, 360);
    ctx.save();
    ctx.globalAlpha *= clamp(1 - t / 0.85);
    opts.paintSprite(maxSpriteSize);
    ctx.restore();
  }

  if (t < 0.36) {
    const flash = 1 - t / 0.36;
    drawRadialGlow(
      ctx,
      x,
      y,
      r * 0.62 * (0.7 + 0.3 * (1 - flash)),
      `rgba(${pal.core},${0.82 * flash})`,
      `rgba(${pal.mid},${0.35 * flash})`,
      `rgba(${pal.outer},0)`
    );
  }

  drawSparks(
    ctx,
    x,
    y,
    r,
    t,
    seed,
    isMega ? 18 : 12,
    `rgba(${pal.ring},1)`,
    `rgba(${pal.core},1)`,
    1.05,
    Math.max(2, r * 0.02),
    reduced
  );
  ctx.restore();
}

function drawMeteorBlast(ctx, x, y, r, t, seed, reduced) {
  const fade = clamp(1 - t);
  const expand = easeOutCubic(Math.min(1, t / 0.4));
  const rad = r * (0.24 + 0.76 * expand);

  ctx.save();
  drawRadialGlow(
    ctx,
    x,
    y,
    rad,
    `rgba(255,240,180,${0.62 * fade})`,
    `rgba(255,112,38,${0.34 * fade})`,
    'rgba(180,32,14,0)'
  );

  // Soft molten fire & smoke plumes without radial lines
  if (t > 0.08) {
    drawPlumes(ctx, x, y, rad, (t - 0.08) / 0.92, seed + 19, 8, '92,40,28', 0.34, reduced);
  }
  if (t < 0.72) {
    drawPlumes(ctx, x, y, rad * 0.92, t / 0.72, seed + 7, 8, '255,118,38', 0.56, reduced);
  }

  if (t < 0.32) {
    const f = 1 - t / 0.32;
    drawRadialGlow(ctx, x, y, r * 0.48, `rgba(255,252,225,${0.9 * f})`, `rgba(255,190,90,${0.4 * f})`, 'rgba(255,120,38,0)');
  }

  drawShards(ctx, x, y, r, t, seed, 12, 'rgba(255,140,48,0.95)', null, reduced);
  ctx.restore();
}

function drawCritBlast(ctx, x, y, r, t, seed, reduced) {
  const fade = clamp(1 - t);
  const expand = easeOutCubic(Math.min(1, t / 0.35));
  const rad = r * (0.25 + 0.75 * expand);

  ctx.save();
  drawRadialGlow(
    ctx,
    x,
    y,
    rad,
    `rgba(255,252,210,${0.62 * fade})`,
    `rgba(255,240,74,${0.28 * fade})`,
    'rgba(255,200,30,0)'
  );

  // Single unified 8-point starburst (long cardinal + shorter diagonal) so no overlap seam appears
  if (t < 0.75) {
    const k = 1 - t / 0.75;
    const rot = seed * 0.3;
    ctx.beginPath();
    for (let i = 0; i < 16; i++) {
      const a = rot + (i * Math.PI) / 8;
      let pointR;
      if (i % 4 === 0) pointR = rad * 0.96;
      else if (i % 2 === 0) pointR = rad * 0.56;
      else pointR = rad * 0.13;
      const px = x + Math.cos(a) * pointR;
      const py = y + Math.sin(a) * pointR;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fillStyle = `rgba(255,244,108,${0.86 * k})`;
    ctx.fill();
  }

  drawSparks(ctx, x, y, r, t, seed, 14, 'rgba(255,240,74,1)', 'rgba(255,255,240,1)', 1.15, Math.max(2, r * 0.018), reduced);
  ctx.restore();
}

function drawAoeReleaseBlast(ctx, x, y, r, t, seed, reduced) {
  const fade = clamp(1 - t);
  const expand = easeOutCubic(Math.min(1, t / 0.3));
  const rad = r * (0.2 + 0.8 * expand);

  ctx.save();
  drawRadialGlow(ctx, x, y, rad, `rgba(220,250,255,${0.48 * fade})`, `rgba(120,224,255,${0.32 * fade})`, 'rgba(70,180,255,0)');
  if (t < 0.55) {
    const k = 1 - t / 0.55;
    drawStarburst(ctx, x, y, rad * 0.85, rad * 0.2, 8, seed * 0.25, `rgba(195,245,255,${0.65 * k})`);
  }
  drawShards(ctx, x, y, r, t, seed, 10, 'rgba(165,238,255,0.88)', null, reduced);
  drawSparks(ctx, x, y, r, t, seed, 14, 'rgba(130,226,255,1)', 'rgba(240,252,255,1)', 1.08, 2.8, reduced);
  ctx.restore();
}

function drawEmergencyBrakeBlast(ctx, x, y, r, t, seed, reduced) {
  const fade = clamp(1 - t);
  const expand = easeOutCubic(Math.min(1, t / 0.35));
  const rad = r * (0.25 + 0.75 * expand);

  ctx.save();
  drawRadialGlow(ctx, x, y, rad, `rgba(220,245,255,${0.45 * fade})`, `rgba(140,210,245,${0.25 * fade})`, 'rgba(90,160,215,0)');
  if (!reduced) {
    for (let i = 0; i < 3; i++) {
      const a0 = seed + i * (TAU / 3) + t * 1.4;
      ctx.beginPath();
      ctx.arc(x, y, rad * (0.55 + i * 0.14), a0, a0 + Math.PI * 0.45);
      ctx.strokeStyle = `rgba(235,250,255,${0.82 * fade})`;
      ctx.lineWidth = Math.max(1.8, r * 0.025 * fade);
      ctx.lineCap = 'round';
      ctx.stroke();
    }
  }
  drawSparks(ctx, x, y, r, t, seed, 12, 'rgba(170,228,255,1)', 'rgba(255,255,255,1)', 1.05, 2.4, reduced);
  ctx.restore();
}

function drawGrazeBlast(ctx, x, y, r, t, seed, reduced) {
  const fade = clamp(1 - t);
  const expand = easeOutCubic(Math.min(1, t / 0.32));
  const rad = r * (0.25 + 0.75 * expand);
  const rgb = '62,240,173';

  ctx.save();
  drawRadialGlow(ctx, x, y, rad, `rgba(225,255,244,${0.55 * fade})`, `rgba(${rgb},${0.3 * fade})`, `rgba(${rgb},0)`);
  if (t < 0.65) {
    const k = 1 - t / 0.65;
    drawStarburst(ctx, x, y, rad * 0.88, rad * 0.16, 4, seed, `rgba(225,255,245,${0.88 * k})`);
  }
  drawSparks(ctx, x, y, r, t, seed, 10, `rgba(${rgb},1)`, 'rgba(240,255,250,1)', 1.05, 2.2, reduced);
  ctx.restore();
}

function drawCrossBurstBlast(ctx, x, y, r, t, seed, reduced) {
  const fade = clamp(1 - t);
  const expand = easeOutCubic(Math.min(1, t / 0.32));
  const rad = r * (0.25 + 0.75 * expand);

  ctx.save();
  drawRadialGlow(ctx, x, y, rad, `rgba(255,230,238,${0.52 * fade})`, `rgba(255,115,152,${0.32 * fade})`, 'rgba(210,45,95,0)');
  if (t < 0.75) {
    const k = 1 - t / 0.75;
    drawStarburst(ctx, x, y, rad * 0.98, rad * 0.12, 4, Math.PI / 4, `rgba(255,135,165,${0.84 * k})`);
  }
  drawSparks(ctx, x, y, r, t, seed, 12, 'rgba(255,145,175,1)', 'rgba(255,245,248,1)', 1.05, 2.4, reduced);
  ctx.restore();
}

function drawKillChainBlast(ctx, x, y, r, t, seed, reduced) {
  const fade = clamp(1 - t);
  const expand = easeOutCubic(Math.min(1, t / 0.35));
  const rad = r * (0.25 + 0.75 * expand);

  ctx.save();
  drawRadialGlow(ctx, x, y, rad, `rgba(255,245,215,${0.5 * fade})`, `rgba(255,158,64,${0.32 * fade})`, 'rgba(255,90,40,0)');
  if (t < 0.6) {
    const k = 1 - t / 0.6;
    drawJaggedBurst(ctx, x, y, rad * 0.75, 7, seed, seed, `rgba(255,178,78,${0.55 * k})`, 0.42);
  }
  drawSparks(ctx, x, y, r, t, seed, 14, 'rgba(255,178,78,1)', 'rgba(255,250,220,1)', 1.12, 2.6, reduced);
  ctx.restore();
}

function drawAnchorBlast(ctx, x, y, r, t, seed, reduced) {
  const fade = clamp(1 - t);
  const expand = easeOutCubic(Math.min(1, t / 0.38));
  const rad = r * (0.25 + 0.75 * expand);

  ctx.save();
  drawRadialGlow(ctx, x, y, rad, `rgba(255,250,225,${0.55 * fade})`, `rgba(255,204,92,${0.3 * fade})`, 'rgba(220,145,40,0)');
  drawStarburst(ctx, x, y, rad * 0.78, rad * 0.24, 4, 0, `rgba(255,245,205,${0.62 * fade})`);
  drawSparks(ctx, x, y, r, t, seed, 12, 'rgba(255,214,104,1)', 'rgba(255,252,235,1)', 1.0, 2.5, reduced);
  ctx.restore();
}

function drawGravityCollapseBlast(ctx, x, y, r, t, seed, reduced) {
  const fade = clamp(1 - t);
  const pulse = t < 0.38 ? 1 - 0.58 * easeOutQuad(t / 0.38) : 0.42 + 0.58 * easeOutCubic((t - 0.38) / 0.62);
  const rad = r * pulse;

  ctx.save();
  drawRadialGlow(ctx, x, y, r * (0.5 + 0.5 * pulse), `rgba(218,175,255,${0.48 * fade})`, `rgba(128,72,235,${0.32 * fade})`, 'rgba(42,16,88,0)');
  if (!reduced) {
    for (let i = 0; i < 4; i++) {
      const a = seed + i * (Math.PI / 2) + t * 3.2;
      ctx.beginPath();
      ctx.arc(x, y, rad * 0.78, a, a + 0.85);
      ctx.strokeStyle = `rgba(220,180,255,${0.8 * fade})`;
      ctx.lineWidth = Math.max(2, r * 0.015 * fade);
      ctx.lineCap = 'round';
      ctx.stroke();
    }
  }
  drawStarburst(ctx, x, y, rad * 0.55, rad * 0.14, 6, -t * 2, `rgba(235,210,255,${0.6 * fade})`);
  drawSparks(ctx, x, y, r, t, seed, 16, 'rgba(195,145,255,1)', 'rgba(250,240,255,1)', 1.05, Math.max(2, r * 0.012), reduced);
  ctx.restore();
}

function drawBumperBlast(ctx, x, y, r, t, seed, reduced, isPop) {
  const fade = clamp(1 - t);
  const expand = easeOutCubic(Math.min(1, t / 0.35));
  const rad = r * (0.3 + 0.7 * expand);
  const main = isPop ? '255,105,210' : '255,212,92';

  ctx.save();
  drawRadialGlow(ctx, x, y, rad, `rgba(255,248,225,${0.55 * fade})`, `rgba(${main},${0.32 * fade})`, `rgba(${main},0)`);
  drawStarburst(ctx, x, y, rad * 0.82, rad * 0.25, 6, seed + t, `rgba(${main},${0.55 * fade})`);
  drawSparks(ctx, x, y, r, t, seed, isPop ? 14 : 10, `rgba(${main},1)`, 'rgba(255,255,255,1)', 1.08, 2.5, reduced);
  ctx.restore();
}

function drawDoomExplosionBlast(ctx, x, y, r, t, seed, reduced) {
  const fade = clamp(1 - t);
  const expand = easeOutCubic(Math.min(1, t / 0.4));
  const rad = r * (0.2 + 0.8 * expand);

  ctx.save();
  drawRadialGlow(ctx, x, y, rad, `rgba(255,236,195,${0.62 * fade})`, `rgba(235,54,72,${0.36 * fade})`, 'rgba(90,10,24,0)');
  if (t < 0.75) {
    const k = 1 - t / 0.75;
    drawStarburst(ctx, x, y, rad * 0.94, rad * 0.22, 8, seed * 0.2, `rgba(255,95,88,${0.55 * k})`);
  }
  drawShards(ctx, x, y, r, t, seed, 14, 'rgba(255,95,88,0.9)', null, reduced);
  drawSparks(ctx, x, y, r, t, seed + 2, 22, 'rgba(255,115,96,1)', 'rgba(255,244,210,1)', 1.1, Math.max(2.5, r * 0.014), reduced);
  ctx.restore();
}

function drawBlindShatterBlast(ctx, x, y, r, t, seed, reduced) {
  const fade = clamp(1 - t);
  const expand = easeOutCubic(Math.min(1, t / 0.32));
  const rad = r * (0.24 + 0.76 * expand);

  ctx.save();
  drawRadialGlow(ctx, x, y, rad, `rgba(240,252,255,${0.55 * fade})`, `rgba(170,232,255,${0.28 * fade})`, 'rgba(110,190,255,0)');
  drawShards(ctx, x, y, r, t, seed, 16, 'rgba(215,245,255,0.88)', null, reduced);
  drawSparks(ctx, x, y, r, t, seed + 5, 12, 'rgba(180,236,255,1)', 'rgba(255,255,255,1)', 1.05, 2.2, reduced);
  ctx.restore();
}

function drawBlindHealPushBlast(ctx, x, y, r, t, seed, reduced) {
  const fade = clamp(1 - t);
  const expand = easeOutCubic(Math.min(1, t / 0.38));
  const rad = r * (0.25 + 0.75 * expand);

  ctx.save();
  drawRadialGlow(ctx, x, y, rad, `rgba(235,255,240,${0.48 * fade})`, `rgba(110,231,183,${0.28 * fade})`, 'rgba(52,211,153,0)');
  drawStarburst(ctx, x, y, rad * 0.75, rad * 0.25, 6, seed * 0.3, `rgba(130,242,196,${0.42 * fade})`);
  drawSparks(ctx, x, y, r, t, seed, 12, 'rgba(130,242,196,1)', 'rgba(253,246,195,1)', 1.0, 2.2, reduced);
  ctx.restore();
}

function drawRouletteBoltBlast(ctx, x, y, r, t, seed, reduced) {
  const fade = clamp(1 - t);
  const expand = easeOutCubic(Math.min(1, t / 0.28));
  const rad = r * (0.25 + 0.75 * expand);

  ctx.save();
  drawRadialGlow(ctx, x, y, rad, `rgba(255,252,225,${0.65 * fade})`, `rgba(255,224,122,${0.35 * fade})`, 'rgba(255,196,55,0)');
  if (t < 0.68) {
    drawStarburst(ctx, x, y, rad * 0.9, rad * 0.16, 6, seed, `rgba(255,246,196,${0.88 * (1 - t / 0.68)})`);
  }
  drawSparks(ctx, x, y, r, t, seed, 10, 'rgba(255,224,122,1)', 'rgba(255,255,245,1)', 1.1, 2.2, reduced);
  ctx.restore();
}

function drawBlindDarknessBlast(ctx, x, y, r, t, seed, reduced) {
  const fade = clamp(1 - t);
  const expand = easeOutCubic(Math.min(1, t / 0.42));
  const rad = r * (0.25 + 0.75 * expand);

  ctx.save();
  drawRadialGlow(ctx, x, y, rad, `rgba(140,86,225,${0.45 * fade})`, `rgba(54,22,92,${0.42 * fade})`, 'rgba(18,8,34,0)');
  drawPlumes(ctx, x, y, rad, t, seed, 9, '54,22,92', 0.45, reduced);
  drawSparks(ctx, x, y, r, t, seed, 14, 'rgba(185,140,255,1)', 'rgba(240,225,255,1)', 1.0, 2.4, reduced);
  ctx.restore();
}

function drawFateJackpotBlast(ctx, x, y, r, t, seed, reduced) {
  const fade = clamp(1 - t);
  const expand = easeOutCubic(Math.min(1, t / 0.38));
  const rad = r * (0.22 + 0.78 * expand);

  ctx.save();
  drawRadialGlow(ctx, x, y, rad, `rgba(255,250,210,${0.62 * fade})`, `rgba(255,210,72,${0.34 * fade})`, 'rgba(235,148,25,0)');
  if (t < 0.75) {
    const k = 1 - t / 0.75;
    drawStarburst(ctx, x, y, rad * 0.9, rad * 0.25, 6, seed * 0.25, `rgba(255,228,108,${0.56 * k})`);
  }
  drawSparks(ctx, x, y, r, t, seed, 18, 'rgba(255,216,78,1)', 'rgba(255,255,235,1)', 1.12, Math.max(2.2, r * 0.014), reduced);
  ctx.restore();
}

function drawFateBlast(ctx, x, y, r, t, seed, reduced) {
  const fade = clamp(1 - t);
  const expand = easeOutCubic(Math.min(1, t / 0.36));
  const rad = r * (0.24 + 0.76 * expand);

  ctx.save();
  drawRadialGlow(ctx, x, y, rad, `rgba(255,242,200,${0.55 * fade})`, `rgba(255,146,68,${0.32 * fade})`, 'rgba(220,76,38,0)');
  drawStarburst(ctx, x, y, rad * 0.84, rad * 0.22, 7, seed * 0.2, `rgba(255,168,78,${0.5 * fade})`);
  drawSparks(ctx, x, y, r, t, seed, 16, 'rgba(255,186,92,1)', 'rgba(255,250,220,1)', 1.08, Math.max(2, r * 0.014), reduced);
  ctx.restore();
}

function drawFateFreezeBlast(ctx, x, y, r, t, seed, reduced) {
  const fade = clamp(1 - t);
  const expand = easeOutCubic(Math.min(1, t / 0.36));
  const rad = r * (0.24 + 0.76 * expand);

  ctx.save();
  drawRadialGlow(ctx, x, y, rad, `rgba(235,252,255,${0.55 * fade})`, `rgba(122,224,255,${0.32 * fade})`, 'rgba(54,158,235,0)');
  if (t < 0.85) {
    drawStarburst(ctx, x, y, rad * 0.86, rad * 0.36, 6, seed * 0.2, `rgba(166,238,255,${0.42 * fade})`);
  }
  drawShards(ctx, x, y, r, t, seed, 12, 'rgba(175,240,255,0.9)', null, reduced);
  ctx.restore();
}

export function blastDurationMs(kind) {
  if (kind === 'crit' || kind === 'rouletteBolt' || kind === 'graze') return 320;
  if (kind === 'aoeRelease') return 420;
  if (kind === 'doomExplosion' || kind === 'gravityCollapse' || kind === 'mega') return 520;
  return 400;
}

export function drawBlastFx(ctx, kind, x, y, r, progress, seed = 0, reduced = false, opts = null) {
  if (!Number.isFinite(x) || !Number.isFinite(y) || !Number.isFinite(progress)) return;
  const t = clamp(progress);
  if (t >= 1) return;
  const radius = Math.max(8, Number.isFinite(r) && r > 0 ? r : 80);
  const numSeed = toNumericSeed(seed);

  switch (kind) {
    case 'meteor':
      drawMeteorBlast(ctx, x, y, radius, t, numSeed, reduced);
      return;
    case 'crit':
      drawCritBlast(ctx, x, y, radius, t, numSeed, reduced);
      return;
    case 'aoeRelease':
      drawAoeReleaseBlast(ctx, x, y, radius, t, numSeed, reduced);
      return;
    case 'emergencyBrake':
      drawEmergencyBrakeBlast(ctx, x, y, radius, t, numSeed, reduced);
      return;
    case 'graze':
      drawGrazeBlast(ctx, x, y, radius, t, numSeed, reduced);
      return;
    case 'crossBurst':
      drawCrossBurstBlast(ctx, x, y, radius, t, numSeed, reduced);
      return;
    case 'killChain':
      drawKillChainBlast(ctx, x, y, radius, t, numSeed, reduced);
      return;
    case 'anchorBlast':
      drawAnchorBlast(ctx, x, y, radius, t, numSeed, reduced);
      return;
    case 'gravityCollapse':
      drawGravityCollapseBlast(ctx, x, y, radius, t, numSeed, reduced);
      return;
    case 'bumperRam':
      drawBumperBlast(ctx, x, y, radius, t, numSeed, reduced, false);
      return;
    case 'bumperPop':
      drawBumperBlast(ctx, x, y, radius, t, numSeed, reduced, true);
      return;
    case 'doomExplosion':
      drawDoomExplosionBlast(ctx, x, y, radius, t, numSeed, reduced);
      return;
    case 'blindShatter':
      drawBlindShatterBlast(ctx, x, y, radius, t, numSeed, reduced);
      return;
    case 'blindHealPush':
      drawBlindHealPushBlast(ctx, x, y, radius, t, numSeed, reduced);
      return;
    case 'rouletteBolt':
      drawRouletteBoltBlast(ctx, x, y, radius, t, numSeed, reduced);
      return;
    case 'blindDarkness':
      drawBlindDarknessBlast(ctx, x, y, radius, t, numSeed, reduced);
      return;
    case 'fateJackpot':
      drawFateJackpotBlast(ctx, x, y, radius, t, numSeed, reduced);
      return;
    case 'fateBlast':
      drawFateBlast(ctx, x, y, radius, t, numSeed, reduced);
      return;
    case 'fateFreeze':
      drawFateFreezeBlast(ctx, x, y, radius, t, numSeed, reduced);
      return;
    case 'mega':
      drawBomberStyleBlast(ctx, x, y, radius, t, numSeed, reduced, 'bomber', { ...opts, mega: true });
      return;
    case 'fire':
    case 'frost':
    case 'toxic':
    case 'rift':
      drawBomberStyleBlast(ctx, x, y, radius, t, numSeed, reduced, kind, opts);
      return;
    default:
      drawBomberStyleBlast(ctx, x, y, radius, t, numSeed, reduced, 'bomber', opts);
  }
}
