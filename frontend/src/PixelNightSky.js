import React, { useEffect, useRef } from 'react';

// 성흔 창 뒤에 깔리는 픽셀 밤하늘. 낮은 해상도 캔버스를 키워 그리고, 별만 깜빡인다.
const PIXEL = 3;
const FRAME_MS = 1000 / 12;
const DRIFT_SEC = 0.9;
const STAR_INTRO_SEC = 1.1;
// 하늘은 세 성운이 모이는 중심(성흔 좌표 500,560)을 축으로 8시간에 한 바퀴 돈다.
const DEFAULT_POLE_V = 0.9;
const SPIN = (Math.PI * 2) / 28800;
// 계약 화면은 1시간에 한 바퀴 돈다.
const AURORA_SPIN = (Math.PI * 2) / 3600;

function pole(w, h, v, u = 0.5) {
  const px = w * u, py = h * v;
  return { px, py, reach: Math.hypot(Math.max(px, w - px), Math.max(py, h - py)) };
}
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
const SKY = [[3, 5, 11], [4, 7, 17], [6, 10, 25], [7, 13, 32], [9, 16, 38], [12, 18, 43], [15, 21, 48], [19, 24, 52]];
// 세 성운: 도전(금빛)·변칙(청록)·운명(보라). 자리는 각 갈래의 노드 무리에 맞춘다.
const NEBULAE = [
  { x: 0.3, y: 0.5, rx: 0.23, ry: 0.36, color: [245, 201, 122] },
  { x: 0.545, y: 0.3, rx: 0.22, ry: 0.28, color: [110, 231, 183] },
  { x: 0.72, y: 0.5, rx: 0.23, ry: 0.36, color: [216, 180, 254] },
];

function rng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function hash(ix, iy) {
  const v = Math.sin(ix * 127.1 + iy * 311.7) * 43758.5453;
  return v - Math.floor(v);
}

function valueNoise(x, y) {
  const ix = Math.floor(x), iy = Math.floor(y);
  const fx = x - ix, fy = y - iy;
  const sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy);
  const a = hash(ix, iy), b = hash(ix + 1, iy), c = hash(ix, iy + 1), d = hash(ix + 1, iy + 1);
  return a + (b - a) * sx + (c - a) * sy + (a - b - c + d) * sx * sy;
}

function cloud(x, y) {
  return valueNoise(x / 14, y / 14) * 0.65 + valueNoise(x / 6, y / 6) * 0.35;
}

// 은하수: 왼쪽 아래에서 오른쪽 위로 흐르는 띠까지의 거리(0~1, 가까울수록 1).
function milkyWay(u, v) {
  const dist = Math.abs(u * 0.55 + v - 0.95) / 1.14;
  return Math.max(0, 1 - dist / 0.16);
}

// 오로라: 색을 고정하지 않고 각도·거리·구름결에 따라 청록→초록→하늘→남보라→분홍으로 번진다.
const AURORA = [[72, 230, 170], [96, 226, 214], [110, 190, 255], [150, 148, 255], [226, 142, 222]];

function auroraColor(t) {
  const f = Math.max(0, Math.min(0.9999, t)) * (AURORA.length - 1);
  const i = Math.floor(f), k = f - i, a = AURORA[i], b = AURORA[i + 1];
  return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
}

// 오로라 층: 봉인 중심 기준 정사각 캔버스에 한 번 그려 두고, 매 프레임 통째로 돌린다.
function paintAurora(ctx, side) {
  const c = side / 2;
  const img = ctx.createImageData(side, side);
  const d = img.data;
  for (let y = 0; y < side; y++) {
    for (let x = 0; x < side; x++) {
      const threshold = (BAYER[(y & 3) * 4 + (x & 3)] + 0.5) / 16;
      const qx = x - c, qy = y - c;
      const rad = Math.hypot(qx, qy) / c;
      const wob = cloud(x, y);
      // 처음과 같은 사인 커튼 질감이되, 중심에서 뻗지 않고 하늘을 가로지르며 큰 잡음으로 휘고 끊긴다.
      const u = qx / c, v = qy / c;
      const bend = valueNoise(u * 1.3 + 7, v * 1.3 + 3) - 0.5;
      const arm = valueNoise(u * 1.6 + 40, v * 1.6 + 8);
      const flow = u * 2.1 + v * 1.2 + bend * 2.4;
      const curtain = Math.pow(0.5 + 0.5 * Math.sin(flow * 5 + wob * 4), 3) * (0.35 + 0.9 * arm);
      const fade = Math.max(0, 1 - Math.max(0, rad - 0.7) / 0.3);
      const level = Math.max(0, Math.min(3, Math.floor(curtain * fade * (0.35 + 0.65 * wob) * 3.6 + threshold - 0.5)));
      if (!level) continue;
      const col = auroraColor(0.5 + 0.5 * Math.sin(u * 2.4 - v * 3.1 + wob * 3 + bend * 3));
      const o = (y * side + x) * 4;
      d[o] = col[0]; d[o + 1] = col[1]; d[o + 2] = col[2]; d[o + 3] = level * 0.07 * 255 * 2;
    }
  }
  ctx.putImageData(img, 0, 0);
}

// 세로 화면은 판을 90도 눕혀 그리므로 성운도 같은 변환(왼쪽=1-y, 위=x)을 따른다.
function nebulaeFor(portrait) {
  if (!portrait) return NEBULAE;
  return NEBULAE.map(n => ({ x: 1 - n.y, y: n.x, rx: n.ry, ry: n.rx, color: n.color }));
}

function paintSky(ctx, w, h, shift, spin, poleV, aurora, poleU, portrait) {
  const P = pole(w, h, poleV, poleU);
  const nebulae = nebulaeFor(portrait);
  const cos = Math.cos(-spin), sin = Math.sin(-spin);
  const img = ctx.createImageData(w, h);
  const d = img.data;
  for (let y = 0; y < h; y++) {
    const t = (y / Math.max(1, h - 1)) * (SKY.length - 1);
    const band = Math.floor(t);
    const frac = t - band;
    for (let x = 0; x < w; x++) {
      const threshold = (BAYER[(y & 3) * 4 + (x & 3)] + 0.5) / 16;
      const base = frac > threshold ? SKY[Math.min(band + 1, SKY.length - 1)] : SKY[band];
      let r = base[0], g = base[1], b = base[2];
      const u = x / w, v = y / h;
      const n = cloud(x + shift, y + shift * 0.35);
      for (let i = 0; !aurora && i < nebulae.length; i++) {
        const neb = nebulae[i];
        const dx = (u - neb.x) / neb.rx, dy = (v - neb.y) / neb.ry;
        const strength = Math.max(0, 1 - (dx * dx + dy * dy)) * (0.35 + 0.65 * n);
        const level = Math.max(0, Math.min(3, Math.floor(strength * 3.4 + threshold - 0.5)));
        if (level) {
          const k = level * 0.06;
          r += (neb.color[0] - r) * k; g += (neb.color[1] - g) * k; b += (neb.color[2] - b) * k;
        }
      }
      const rx = x - P.px, ry = y - P.py;
      const mw = aurora ? 0 : milkyWay((P.px + rx * cos - ry * sin) / w, (P.py + rx * sin + ry * cos) / h) * (0.4 + 0.6 * n);
      if (mw * 2.2 + threshold - 0.5 >= 1) { r += 6; g += 7; b += 11; }
      const o = (y * w + x) * 4;
      d[o] = r; d[o + 1] = g; d[o + 2] = b; d[o + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
}

function makeStars(w, h, poleV, poleU) {
  const rand = rng(0x5eed + w * 31 + h);
  const stars = [];
  const P = pole(w, h, poleV, poleU);
  // 폰처럼 작은 화면은 같은 밀도로 깔면 별이 몇 개 안 보인다. 화면이 작을수록 더 촘촘히 깐다.
  const dense = Math.min(2.4, Math.max(1, Math.sqrt(90000 / (w * h))));
  const want = Math.round((Math.PI * P.reach * P.reach * dense) / 240);
  let tries = 0;
  while (stars.length < want && tries < want * 6) {
    tries++;
    const r = P.reach * Math.sqrt(rand()), a = rand() * Math.PI * 2;
    const x = P.px + Math.cos(a) * r, y = P.py + Math.sin(a) * r;
    if (rand() > 0.35 + milkyWay(x / w, y / h) * 0.65) continue;
    const roll = rand();
    const kind = roll < 0.015 ? 2 : roll < 0.18 ? 1 : 0;
    const tint = rand();
    stars.push({
      r, a, kind,
      base: kind === 0 ? 0.14 + rand() * 0.22 : 0.45 + rand() * 0.3,
      color: tint < 0.15 ? '255,226,170' : tint < 0.3 ? '190,215,255' : '235,242,255',
      twinkle: kind > 0 || rand() < 0.3,
      speed: 0.6 + rand() * 1.8,
      phase: rand() * Math.PI * 2,
      appear: 0.08 + (r / P.reach) * STAR_INTRO_SEC * 0.7 + rand() * STAR_INTRO_SEC * 0.3,
    });
  }
  return stars;
}

function makeDust(w, h) {
  const rand = rng(0xd057 + w + h * 7);
  const dust = [];
  const count = Math.max(12, Math.round((w * h) / 2600));
  for (let i = 0; i < count; i++) {
    dust.push({
      x: rand() * w, y: rand() * h,
      vx: 0.6 + rand() * 1.4, vy: -(0.2 + rand() * 0.6),
      alpha: 0.12 + rand() * 0.2,
      color: rand() < 0.5 ? '200,230,255' : '255,232,190',
    });
  }
  return dust;
}

function drawDust(ctx, dust, time, w, h) {
  for (let i = 0; i < dust.length; i++) {
    const m = dust[i];
    const x = Math.floor((((m.x + m.vx * time) % w) + w) % w);
    const y = Math.floor((((m.y + m.vy * time) % h) + h) % h);
    ctx.fillStyle = `rgba(${m.color},${m.alpha})`;
    ctx.fillRect(x, y, 1, 1);
  }
}

function drawStars(ctx, stars, time, introAge, spin, poleV, poleU) {
  const w = ctx.canvas.width, h = ctx.canvas.height;
  const P = pole(w, h, poleV, poleU);
  for (let i = 0; i < stars.length; i++) {
    const s = stars[i];
    const since = introAge - s.appear;
    if (since < 0) continue;
    const x = Math.round(P.px + Math.cos(s.a + spin) * s.r);
    const y = Math.round(P.py + Math.sin(s.a + spin) * s.r);
    if (x < -2 || y < -2 || x > w + 2 || y > h + 2) continue;
    let b = s.base;
    if (since < 0.16) b = Math.min(1, b * 2.2);
    if (s.twinkle) b *= [0.35, 0.7, 1][Math.floor((Math.sin(time * s.speed + s.phase) + 1) * 1.5) % 3];
    ctx.fillStyle = `rgba(${s.color},${b})`;
    ctx.fillRect(x, y, 1, 1);
    if (s.kind === 2) {
      ctx.fillStyle = `rgba(${s.color},${b * 0.55})`;
      ctx.fillRect(x - 1, y, 1, 1); ctx.fillRect(x + 1, y, 1, 1);
      ctx.fillRect(x, y - 1, 1, 1); ctx.fillRect(x, y + 1, 1, 1);
      if (b > 0.6) {
        ctx.fillStyle = `rgba(${s.color},${b * 0.25})`;
        ctx.fillRect(x - 2, y, 1, 1); ctx.fillRect(x + 2, y, 1, 1);
        ctx.fillRect(x, y - 2, 1, 1); ctx.fillRect(x, y + 2, 1, 1);
      }
    }
  }
}

function drawMeteor(ctx, m, time) {
  const age = (time - m.start) / m.life;
  if (age < 0 || age > 1) return;
  const headX = m.x + m.dx * age * m.length, headY = m.y + m.dy * age * m.length;
  const fade = age < 0.8 ? 1 : (1 - age) / 0.2;
  for (let i = 0; i < 7; i++) {
    ctx.fillStyle = `rgba(255,246,214,${(1 - i / 7) * fade})`;
    ctx.fillRect(Math.round(headX - m.dx * i), Math.round(headY - m.dy * i), 1, 1);
  }
}

const BRANCH_TO_NEBULA = { power: 0, tempo: 1, fortune: 2 };

function drawNebulaPulse(ctx, neb, strength, w, h) {
  if (strength <= 0.01) return;
  const cx = neb.x * w, cy = neb.y * h;
  const rx = neb.rx * w, ry = neb.ry * h;
  const x0 = Math.max(0, Math.floor(cx - rx));
  const x1 = Math.min(w - 1, Math.ceil(cx + rx));
  const y0 = Math.max(0, Math.floor(cy - ry));
  const y1 = Math.min(h - 1, Math.ceil(cy + ry));
  const [cr, cg, cb] = neb.color;
  // 2px 격자 디더링으로 3px 밤하늘 톤에 맞는 성운 점화 글로우를 가볍게 덧씌운다.
  for (let y = y0; y <= y1; y += 2) {
    const dy = (y - cy) / ry;
    const dy2 = dy * dy;
    for (let x = x0; x <= x1; x += 2) {
      const dx = (x - cx) / rx;
      const falloff = 1 - (dx * dx + dy2);
      if (falloff <= 0) continue;
      const threshold = (BAYER[((y >> 1) & 3) * 4 + ((x >> 1) & 3)] + 0.5) / 16;
      const intensity = falloff * falloff * strength;
      if (intensity * 1.45 < threshold) continue;
      ctx.fillStyle = `rgba(${cr},${cg},${cb},${Math.min(0.32, intensity * 0.36)})`;
      ctx.fillRect(x, y, 2, 2);
    }
  }
}

export default function PixelNightSky({ poleV = DEFAULT_POLE_V, poleU = 0.5, portrait = false, aurora = false, skyEvent = null }) {
  const canvasRef = useRef(null);
  const reactionRef = useRef({ pulses: [], pendingMeteors: 0 });
  const lastEventIdRef = useRef(0);

  useEffect(() => {
    if (!skyEvent || !skyEvent.id || skyEvent.id === lastEventIdRef.current) return;
    lastEventIdRef.current = skyEvent.id;
    const now = performance.now() / 1000;
    if (skyEvent.branch === 'all') {
      [0, 1, 2].forEach(idx => reactionRef.current.pulses.push({ idx, start: now, dur: 0.75, peak: 0.85 }));
    } else if (BRANCH_TO_NEBULA[skyEvent.branch] != null) {
      reactionRef.current.pulses.push({
        idx: BRANCH_TO_NEBULA[skyEvent.branch],
        start: now,
        dur: skyEvent.strong ? 0.85 : 0.65,
        peak: skyEvent.strong ? 1 : 0.72,
      });
    }
    if (skyEvent.meteors > 0) {
      reactionRef.current.pendingMeteors += skyEvent.meteors;
    }
  }, [skyEvent]);

  useEffect(() => {
    const canvas = canvasRef.current;
    const host = canvas && canvas.parentElement;
    if (!host) return undefined;
    const ctx = canvas.getContext('2d');
    const sky = document.createElement('canvas');
    const glow = document.createElement('canvas');
    const spinRate = aurora ? AURORA_SPIN : SPIN;
    const still = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let stars = [], dust = [], frame = 0, last = 0, meteors = [], nextMeteor = 4, shift = 0, lastDrift = 0;
    const introStart = performance.now() / 1000;
    const rand = rng(Date.now());

    const spawnMeteor = (time, delay = 0) => {
      const dir = rand() < 0.5 ? -1 : 1;
      meteors.push({
        x: canvas.width * (0.15 + rand() * 0.7),
        y: canvas.height * rand() * 0.35,
        dx: dir * 0.85,
        dy: 0.55,
        length: 40 + rand() * 40,
        start: time + delay,
        life: 0.9,
      });
    };

    const render = time => {
      ctx.drawImage(sky, 0, 0);
      if (!aurora && !still && reactionRef.current.pulses.length) {
        const nebs = nebulaeFor(portrait);
        reactionRef.current.pulses = reactionRef.current.pulses.filter(p => time < p.start + p.dur);
        reactionRef.current.pulses.forEach(p => {
          const t = (time - p.start) / p.dur;
          if (t < 0 || t > 1) return;
          const env = t < 0.18 ? t / 0.18 : 1 - (t - 0.18) / 0.82;
          const neb = nebs[p.idx];
          if (neb) drawNebulaPulse(ctx, neb, env * p.peak, canvas.width, canvas.height);
        });
      }
      if (aurora && glow.width > 1) {
        const P = pole(canvas.width, canvas.height, poleV, poleU);
        ctx.save();
        ctx.imageSmoothingEnabled = false;
        ctx.translate(Math.round(P.px), Math.round(P.py));
        ctx.rotate(still ? 0 : time * spinRate);
        ctx.drawImage(glow, -glow.width / 2, -glow.height / 2);
        ctx.restore();
      }
      if (!still && !aurora) drawDust(ctx, dust, time, canvas.width, canvas.height);
      drawStars(ctx, stars, time, still ? Infinity : time - introStart, still ? 0 : time * spinRate, poleV, poleU);
      for (let i = 0; i < meteors.length; i++) drawMeteor(ctx, meteors[i], time);
    };
    const resize = () => {
      const w = Math.max(1, Math.ceil(host.clientWidth / PIXEL));
      const h = Math.max(1, Math.ceil(host.clientHeight / PIXEL));
      if (w === canvas.width && h === canvas.height) return;
      canvas.width = sky.width = w;
      canvas.height = sky.height = h;
      paintSky(sky.getContext('2d'), w, h, shift, 0, poleV, aurora, poleU, portrait);
      if (aurora) {
        const P = pole(w, h, poleV, poleU);
        glow.width = glow.height = Math.ceil(P.reach * 2);
        paintAurora(glow.getContext('2d'), glow.width);
      }
      stars = makeStars(w, h, poleV, poleU);
      dust = makeDust(w, h);
      render(performance.now() / 1000);
    };
    const tick = now => {
      frame = requestAnimationFrame(tick);
      if (now - last < FRAME_MS) return;
      last = now;
      const time = now / 1000;
      if (time - lastDrift > DRIFT_SEC) {
        lastDrift = time;
        if (!aurora) {
          shift += 1;
          paintSky(sky.getContext('2d'), sky.width, sky.height, shift, time * spinRate, poleV, aurora, poleU, portrait);
        }
      }
      if (reactionRef.current.pendingMeteors > 0) {
        const count = Math.min(3, reactionRef.current.pendingMeteors);
        reactionRef.current.pendingMeteors = 0;
        for (let i = 0; i < count; i++) spawnMeteor(time, i * 0.22);
      }
      if (time > nextMeteor && meteors.length === 0) {
        spawnMeteor(time, 0);
        nextMeteor = time + 6 + rand() * 8;
      }
      if (meteors.length) {
        meteors = meteors.filter(m => time <= m.start + m.life);
      }
      render(time);
    };

    resize();
    const observer = new ResizeObserver(resize);
    observer.observe(host);
    if (!still) {
      nextMeteor = performance.now() / 1000 + 3;
      frame = requestAnimationFrame(tick);
    }
    return () => {
      observer.disconnect();
      cancelAnimationFrame(frame);
    };
  }, [poleV, poleU, portrait, aurora]);
  return <canvas ref={canvasRef} className="pixel-night-sky" aria-hidden="true" />;
}
