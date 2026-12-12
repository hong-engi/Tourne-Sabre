import emblemSrc from './assets/pixel/augments/1231-roulette-center-emblem.png';
import pinSrc from './assets/pixel/augments/1232-roulette-pointer-pin.png';
import doomWheelSrc from './assets/pixel/augments/1233-doom-roulette-wheel.png';
import blindWheelSrc from './assets/pixel/augments/1234-blind-roulette-wheel.png';
import fateWheelSrc from './assets/pixel/augments/1235-fate-floor-roulette-wheel.png';
import iconJackpot from './assets/pixel/augments/248-augment-hud-golden-coin-flip.png';
import iconCharge from './assets/pixel/augments/247-augment-hud-double-or-nothing.png';
import iconExplosion from './assets/pixel/skills/exec-circle.png';
import iconBumper from './assets/pixel/skills/barrier.png';
import iconGravity from './assets/pixel/skills/gravity-well.png';
import iconFrenzy from './assets/pixel/skills/accel.png';
import iconShatter from './assets/pixel/skills/slam.png';
import iconHeal from './assets/pixel/skills/heal.png';
import iconBolts from './assets/pixel/skills/smite.png';
import iconBlind from './assets/pixel/skills/exhaust.png';
import iconBeam from './assets/pixel/augments/226-augment-hud-laser-pointer.png';
import iconBlast from './assets/pixel/skills/ember-bloom.png';
import iconFreeze from './assets/pixel/skills/freeze-wave.png';

const emblemImg = new Image();
emblemImg.src = emblemSrc;
const pinImg = new Image();
pinImg.src = pinSrc;
const wheelImgs = {
  doom: Object.assign(new Image(), { src: doomWheelSrc }),
  blind: Object.assign(new Image(), { src: blindWheelSrc }),
  fate: Object.assign(new Image(), { src: fateWheelSrc }),
};
const slotIcons = {
  jackpot: Object.assign(new Image(), { src: iconJackpot }),
  charge: Object.assign(new Image(), { src: iconCharge }),
  explosion: Object.assign(new Image(), { src: iconExplosion }),
  bumper: Object.assign(new Image(), { src: iconBumper }),
  gravity: Object.assign(new Image(), { src: iconGravity }),
  frenzy: Object.assign(new Image(), { src: iconFrenzy }),
  shatter: Object.assign(new Image(), { src: iconShatter }),
  heal: Object.assign(new Image(), { src: iconHeal }),
  bolts: Object.assign(new Image(), { src: iconBolts }),
  blind: Object.assign(new Image(), { src: iconBlind }),
  beam: Object.assign(new Image(), { src: iconBeam }),
  blast: Object.assign(new Image(), { src: iconBlast }),
  freeze: Object.assign(new Image(), { src: iconFreeze }),
};

const state = {
  doom: null,
  blind: null,
  fate: null,
  iconPops: [],
  lastDoomSpinId: null,
  lastBlindSpinId: null,
  lastFateSpinId: null,
};

export function resetRouletteUi() {
  state.doom = null;
  state.blind = null;
  state.fate = null;
  state.iconPops = [];
  state.lastDoomSpinId = null;
  state.lastBlindSpinId = null;
  state.lastFateSpinId = null;
}

export function isDoomRoulettePaused() {
  return !!(state.doom && !state.doom.resolved);
}

function easeOutQuint(t) {
  const c = Math.max(0, Math.min(1, t));
  return 1 - Math.pow(1 - c, 5);
}

function targetRotationFor(slots, winIdx, extraTurns) {
  const slot = slots[winIdx] || slots[0];
  const mid = (slot.start + slot.end) * 0.5;
  const base = -Math.PI / 2 - mid;
  const norm = ((base % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
  return norm + extraTurns * Math.PI * 2;
}

function pushIconPop(key, jackpot, mult, now) {
  if (!key) return;
  state.iconPops.push({
    key,
    jackpot: !!jackpot,
    mult: mult || 1,
    born: now,
    durationMs: jackpot ? 1200 : 850,
  });
}

export function startDoomRoulette(data, now, onResolve) {
  if (!data || !data.slots || !data.slots.length) return;
  if (data.spinId && data.spinId === state.lastDoomSpinId) return;
  state.lastDoomSpinId = data.spinId;
  const spinMs = Math.max(1200, data.spinMs || 2200);
  const stopAngle = targetRotationFor(data.slots, data.winIdx || 0, 5);
  state.doom = {
    spinId: data.spinId,
    slots: data.slots,
    winIdx: data.winIdx || 0,
    mult: data.mult || 1,
    startAt: now,
    spinMs,
    braked: false,
    startAngle: 0,
    stopAngle,
    resolved: false,
    holdUntil: 0,
    fadeUntil: 0,
    onResolve,
    lastPegIdx: -1,
    pinKickAt: 0,
  };
}

export function brakeDoomRoulette(now) {
  const d = state.doom;
  if (!d || d.resolved || d.braked) return false;
  const elapsed = now - d.startAt;
  if (elapsed < 320 || elapsed >= d.spinMs - 250) return false;
  const curT = Math.min(1, elapsed / d.spinMs);
  const curAngle = d.startAngle + (d.stopAngle - d.startAngle) * easeOutQuint(curT);
  d.startAngle = curAngle;
  d.startAt = now;
  d.spinMs = 520;
  d.braked = true;
  return true;
}

export function onDoomRouletteResult(data, now) {
  if (!data) return;
  pushIconPop(data.key, data.jackpot, data.mult, now);
}

export function startBlindRoulette(data, now) {
  if (!data || !data.slots || !data.slots.length) return;
  if (data.spinId && data.spinId === state.lastBlindSpinId) return;
  state.lastBlindSpinId = data.spinId;
  const spinMs = Math.max(900, data.spinMs || 1800);
  const stopAngle = targetRotationFor(data.slots, data.winIdx || 0, 4);
  state.blind = {
    spinId: data.spinId,
    slots: data.slots,
    winIdx: data.winIdx || 0,
    startAt: now,
    spinMs,
    stopAngle,
    lastRot: 0,
    shatterAt: 0,
    lastPegIdx: -1,
    pinKickAt: 0,
  };
}

export function onBlindRouletteResult(data, now) {
  if (!data) return;
  if (state.blind && !state.blind.shatterAt) {
    state.blind.shatterAt = now;
  }
  pushIconPop(data.key, data.jackpot, 1, now);
}

export function startFateFloorRoulette(data, now) {
  if (!data || !data.slots || !data.slots.length) return;
  if (data.spinId && data.spinId === state.lastFateSpinId) return;
  state.lastFateSpinId = data.spinId;
  const spinMs = Math.max(700, data.spinMs || 1400);
  const slot = data.slots[data.winIdx || 0] || data.slots[0];
  const mid = (slot.start + slot.end) * 0.5;
  const target = (((data.winAngle || 0) - mid) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2);
  state.fate = {
    spinId: data.spinId,
    slots: data.slots,
    winIdx: data.winIdx || 0,
    winAngle: data.winAngle || 0,
    radius: data.radius || 380,
    startAt: now,
    spinMs,
    stopAngle: target + 3 * Math.PI * 2,
    endAt: now + spinMs + 480,
    lastPegIdx: -1,
    pinKickAt: 0,
  };
}

export function onFateFloorResult(data, mePos, now) {
  if (!data) return;
  pushIconPop(data.key, data.jackpot, 1, now);
}

// Track wheel rim pegs (18 pegs around perimeter) so pointer physically catches & flicks on pegs
function pegIndexFor(rot, pegCount) {
  return Math.floor((((rot % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2)) / ((Math.PI * 2) / pegCount));
}

function pinKickAngle(now, kickAt) {
  const dt = now - kickAt;
  if (dt < 0 || dt > 140) return 0;
  // Sharp snap-back flick when peg pushes the pointer tip
  const p = dt / 140;
  return -0.42 * (1 - p) * Math.cos(p * Math.PI * 1.5);
}

function drawWheelCore(ctx, cx, cy, r, slots, rot, opts) {
  const highlightIdx = opts.highlightIdx != null ? opts.highlightIdx : -1;
  const flash = opts.flash || 0;
  const hot = opts.hot || 0;
  const alpha = opts.alpha != null ? opts.alpha : 1;
  const showIcons = opts.showIcons !== false;
  const wheelImg = opts.kind ? wheelImgs[opts.kind] : null;
  const hasSprite = !!(wheelImg && wheelImg.complete && wheelImg.naturalWidth > 0);
  // Outer circular rim sits at exact radius `r` (blind's sawtooth blades protrude beyond its rim).
  const drawR = opts.kind === 'blind' ? r * 1.18 : r;
  const innerR = opts.kind === 'blind' ? r * 0.74 : r * 0.84;

  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(cx, cy);

  // Sprite, highlight wedge, and icons all share the exact same `ctx.rotate(rot)` frame
  // (slots are defined in standard Canvas radians matching the painted sprite wedges).
  ctx.save();
  ctx.rotate(rot);
  if (hasSprite) {
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(wheelImg, -drawR, -drawR, drawR * 2, drawR * 2);
  }

  for (let i = 0; i < slots.length; i++) {
    const s = slots[i];
    const isWin = i === highlightIdx;
    if (isWin && flash > 0) {
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.arc(0, 0, innerR, s.start, s.end);
      ctx.closePath();
      ctx.save();
      ctx.globalAlpha = alpha * flash * 0.42;
      ctx.fillStyle = s.jackpot ? '#fff9b8' : '#ffffff';
      ctx.fill();
      ctx.restore();
    }

    // Crisp pixel icon badge inlaid inside each painted wedge (NO Korean text!)
    if (showIcons) {
      const mid = (s.start + s.end) * 0.5;
      const ic = slotIcons[s.key];
      if (ic && ic.complete && ic.naturalWidth > 0) {
        const spanFactor = Math.min(1, (s.span || 0.7) / 0.85);
        const isFate = opts.kind === 'fate';
        const iconSize = s.jackpot
          ? Math.max(22, Math.round(innerR * (isFate ? 0.16 : 0.22)))
          : Math.max(36, Math.round(innerR * (isFate ? 0.28 : 0.42) * (0.78 + 0.22 * spanFactor)));
        const iconDist = s.jackpot ? innerR * 0.72 : innerR * 0.61;
        ctx.save();
        ctx.rotate(mid);
        ctx.translate(iconDist, 0);
        ctx.rotate(Math.PI / 2);
        // Subtle dark recessed socket so icons blend seamlessly into the wheel
        if (!s.jackpot) {
          const sockR = iconSize * 0.54;
          ctx.beginPath();
          ctx.arc(0, 0, sockR, 0, Math.PI * 2);
          ctx.fillStyle = 'rgba(6, 9, 18, 0.38)';
          ctx.fill();
          ctx.lineWidth = 1.5;
          ctx.strokeStyle = 'rgba(210, 185, 130, 0.26)';
          ctx.stroke();
        }
        ctx.imageSmoothingEnabled = false;
        ctx.drawImage(ic, -iconSize / 2, -iconSize / 2, iconSize, iconSize);
        ctx.restore();
      }
    }
  }
  ctx.restore();

  // Center emblem (pixel-crisp Nano Banana medallion)
  const embSize = Math.round(innerR * 0.38);
  if (emblemImg.complete && emblemImg.naturalWidth > 0) {
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(emblemImg, -embSize / 2, -embSize / 2, embSize, embSize);
    ctx.restore();
  }

  // Numeric multiplier badge only (no Korean text) when x2+ is stacked
  if (hot > 1) {
    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = 'bold 20px monospace';
    ctx.lineWidth = 4;
    ctx.strokeStyle = '#1b0908';
    ctx.strokeText(`×${hot}`, 0, -embSize * 0.52);
    ctx.fillStyle = '#ffd84a';
    ctx.fillText(`×${hot}`, 0, -embSize * 0.52);
    ctx.restore();
  }

  ctx.restore();
}

// Pointer pin anchored at its top ruby pivot (y=0.22*size) so its bottom arrow tip (y=0.94*size)
// reaches deep across the rim studs and into the top of the winning wedge.
function drawPointerPin(ctx, cx, rimTopY, size, kick, alpha) {
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(cx, rimTopY - size * 0.14);
  ctx.rotate(kick);
  if (pinImg.complete && pinImg.naturalWidth > 0) {
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(pinImg, -size / 2, -size * 0.22, size, size);
  }
  ctx.restore();
}

// Shatter the actual Blind Roulette wheel sprite into 8 clipped wedge pieces flying outward
function drawBlindWheelShatter(ctx, cx, cy, r, rot, slots, progress) {
  const wheelImg = wheelImgs.blind;
  if (!wheelImg || !wheelImg.complete || !(wheelImg.naturalWidth > 0)) return;
  const pieces = 8;
  const step = (Math.PI * 2) / pieces;
  const drawR = r * 1.18;
  const alpha = Math.max(0, 1 - progress * progress) * 0.78;

  ctx.save();
  ctx.globalAlpha = alpha;
  for (let i = 0; i < pieces; i++) {
    const a0 = i * step;
    const a1 = a0 + step;
    const mid = a0 + step * 0.5;
    const fly = progress * progress * r * 0.95;
    const ox = Math.cos(mid) * fly;
    const oy = Math.sin(mid) * fly;
    const spin = (i % 2 ? 1 : -1) * progress * 0.65;

    ctx.save();
    ctx.translate(cx + ox, cy + oy);
    ctx.rotate(spin);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.arc(0, 0, drawR * 1.05, a0, a1);
    ctx.closePath();
    ctx.clip();
    ctx.rotate(rot);
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(wheelImg, -drawR, -drawR, drawR * 2, drawR * 2);
    ctx.restore();
  }
  ctx.restore();
}

// World-space drawing: Fate Floor Roulette disc under the drawn knight
export function drawFateFloorWorld(ctx, mePos, camera, width, height, now, reduced) {
  if (!mePos || !camera || !state.fate) return;
  const f = state.fate;
  if (now >= f.endAt) {
    state.fate = null;
    return;
  }
  const sx = width / 2 + mePos.x - camera.x;
  const sy = height / 2 + mePos.y - camera.y;
  const elapsed = now - f.startAt;
  const t = Math.min(1, elapsed / f.spinMs);
  const rot = reduced ? f.stopAngle : f.stopAngle * easeOutQuint(t);
  const stopped = t >= 1;
  const fadeOut = stopped ? Math.max(0, 1 - (now - (f.startAt + f.spinMs)) / 480) : 1;
  const fadeIn = Math.min(1, elapsed / 180);
  const alpha = fadeIn * fadeOut * 0.68;

  const peg = pegIndexFor(rot, 16);
  if (!stopped && peg !== f.lastPegIdx) {
    f.lastPegIdx = peg;
    f.pinKickAt = now;
  }
  const kick = stopped ? 0 : pinKickAngle(now, f.pinKickAt);

  ctx.save();
  drawWheelCore(ctx, sx, sy, f.radius, f.slots, rot, {
    kind: 'fate',
    alpha,
    highlightIdx: stopped ? f.winIdx : -1,
    flash: stopped ? Math.sin((now - f.startAt) * 0.04) * 0.5 + 0.5 : 0,
    showIcons: true,
  });
  // Pointer pin physically overlapping the rim at winAngle
  ctx.save();
  ctx.translate(sx, sy);
  ctx.rotate(f.winAngle + Math.PI / 2);
  drawPointerPin(ctx, 0, -f.radius, Math.max(48, Math.round(f.radius * 0.16)), kick, fadeIn * fadeOut);
  ctx.restore();
  ctx.restore();
}

// Screen-space overlays: Blind Roulette + Doom Roulette + Icon-only winning pop (NO Korean text)
export function drawRouletteOverlays(ctx, width, height, now, reduced) {
  const cx = width / 2;
  const cy = height / 2;

  // 1. Blind Roulette (giant translucent pixel-art chakram wheel covering battlefield)
  if (state.blind) {
    const b = state.blind;
    const r = Math.min(width, height) * 0.37;
    if (b.shatterAt) {
      const sage = now - b.shatterAt;
      if (sage > 460) {
        state.blind = null;
      } else {
        drawBlindWheelShatter(ctx, cx, cy, r, b.lastRot || b.stopAngle, b.slots, sage / 460);
      }
    } else {
      const elapsed = now - b.startAt;
      const t = Math.min(1, elapsed / b.spinMs);
      const rot = reduced ? b.stopAngle : b.stopAngle * easeOutQuint(t);
      b.lastRot = rot;
      const peg = pegIndexFor(rot, 20);
      if (t < 1 && peg !== b.lastPegIdx) {
        b.lastPegIdx = peg;
        b.pinKickAt = now;
      }
      const kick = t >= 1 ? 0 : pinKickAngle(now, b.pinKickAt);
      const fadeIn = Math.min(1, elapsed / 180);

      drawWheelCore(ctx, cx, cy, r, b.slots, rot, {
        kind: 'blind',
        alpha: fadeIn * 0.74,
        highlightIdx: t >= 1 ? b.winIdx : -1,
        flash: t >= 1 ? 1 : 0,
        showIcons: true,
      });
      drawPointerPin(ctx, cx, cy - r * 0.92, 64, kick, fadeIn * 0.95);
      if (elapsed > b.spinMs + 1600) state.blind = null;
    }
  }

  // 2. Doom Roulette (paused central wheel)
  if (state.doom) {
    const d = state.doom;
    const elapsed = now - d.startAt;
    const t = Math.min(1, elapsed / d.spinMs);
    const rot = reduced ? d.stopAngle : d.startAngle + (d.stopAngle - d.startAngle) * easeOutQuint(t);

    if (t >= 1 && !d.holdUntil) {
      d.holdUntil = now + 620;
      d.fadeUntil = d.holdUntil + 240;
    }
    if (d.holdUntil && now >= d.holdUntil && !d.resolved) {
      d.resolved = true;
      if (typeof d.onResolve === 'function') d.onResolve(d.spinId);
    }
    if (d.fadeUntil && now >= d.fadeUntil) {
      state.doom = null;
    } else {
      const fade = d.fadeUntil && now > d.holdUntil ? Math.max(0, 1 - (now - d.holdUntil) / 240) : 1;
      const r = Math.min(210, Math.min(width, height) * 0.35);

      ctx.save();
      ctx.fillStyle = `rgba(6, 10, 22, ${0.56 * fade})`;
      ctx.fillRect(0, 0, width, height);
      ctx.restore();

      const peg = pegIndexFor(rot, 24);
      if (t < 1 && peg !== d.lastPegIdx) {
        d.lastPegIdx = peg;
        d.pinKickAt = now;
      }
      const kick = t >= 1 ? 0 : pinKickAngle(now, d.pinKickAt);

      drawWheelCore(ctx, cx, cy, r, d.slots, rot, {
        kind: 'doom',
        alpha: fade,
        highlightIdx: t >= 1 ? d.winIdx : -1,
        flash: t >= 1 ? Math.sin((now - d.holdUntil) * 0.03) * 0.5 + 0.5 : 0,
        hot: d.mult,
        showIcons: true,
      });
      // Pin tip overlaps the wheel rim so it physically catches on the rim studs
      drawPointerPin(ctx, cx, cy - r, 62, kick, fade);

      // When stopped, pop the winning slot's pixel icon cleanly in the center (no text!)
      if (t >= 1) {
        const winSlot = d.slots[d.winIdx] || d.slots[0];
        const ic = winSlot && slotIcons[winSlot.key];
        if (ic && ic.complete && ic.naturalWidth > 0) {
          const popT = Math.min(1, (now - (d.holdUntil - 620)) / 220);
          const scale = 0.7 + 0.45 * Math.sin(popT * Math.PI * 0.7);
          const sz = Math.round(72 * scale);
          ctx.save();
          ctx.globalAlpha = fade;
          ctx.imageSmoothingEnabled = false;
          ctx.drawImage(ic, cx - sz / 2, cy - sz / 2, sz, sz);
          ctx.restore();
        }
      }
    }
  }

  // 3. Brief icon-only result pop at top-center (NO Korean text!)
  if (state.iconPops.length) {
    const alive = [];
    for (const pop of state.iconPops) {
      const age = now - pop.born;
      if (age >= pop.durationMs) continue;
      alive.push(pop);
      const ic = slotIcons[pop.key];
      if (!ic || !ic.complete || !(ic.naturalWidth > 0)) continue;
      const p = age / pop.durationMs;
      const alpha = Math.min(1, age / 100) * Math.min(1, (pop.durationMs - age) / 260);
      const sz = Math.round((pop.jackpot ? 68 : 52) * (0.85 + Math.sin(Math.min(1, p * 3) * Math.PI * 0.5) * 0.25));
      const y = 78 - p * 18;
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(ic, cx - sz / 2, y - sz / 2, sz, sz);
      if (pop.mult > 1 && pop.key === 'charge') {
        ctx.textAlign = 'center';
        ctx.font = 'bold 20px monospace';
        ctx.lineWidth = 4;
        ctx.strokeStyle = '#1b0908';
        ctx.strokeText(`×${pop.mult}`, cx, y + sz * 0.6);
        ctx.fillStyle = '#ffd84a';
        ctx.fillText(`×${pop.mult}`, cx, y + sz * 0.6);
      }
      ctx.restore();
    }
    state.iconPops = alive;
  }
}
