import React, { useEffect, useMemo, useRef, useState } from 'react';

// 계약판 장식 캔버스: 룬 문자 고리와 봉인 사슬. 무대 640×640 좌표를 2칸당 1픽셀(320×320)로 그린다.
const STAGE = 640;
const CELLS = 320;
const HALF = CELLS / 2;

// 5×5 픽셀 룬. 바깥쪽이 위가 되도록 고리를 따라 돌려 찍는다.
const RUNES = [
  ['#.#.#', '#.#.#', '.###.', '..#..', '..#..'],
  ['..#..', '..##.', '..#.#', '..##.', '..#..'],
  ['#...#', '##.##', '#.#.#', '##.##', '#...#'],
  ['..#..', '.###.', '#.#.#', '..#..', '..#..'],
  ['#####', '..#..', '..#..', '..#..', '#####'],
  ['#..#.', '#.#..', '##...', '#.#..', '#..#.'],
  ['..#..', '.#.#.', '#...#', '.#.#.', '..#..'],
  ['#...#', '.#.#.', '..#..', '..#..', '..#..'],
  ['#.#..', '##.#.', '#.#.#', '#..#.', '#....'],
  ['#....', '##...', '#.#..', '#..#.', '#...#'],
  ['.###.', '#...#', '..#..', '#...#', '.###.'],
  ['#..#.', '#..#.', '####.', '#..#.', '#..#.'],
];

function useCanvasDraw(draw, key) {
  const ref = useRef(null);
  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, CELLS, CELLS);
    draw(ctx);
  }, [key]); // eslint-disable-line react-hooks/exhaustive-deps
  return ref;
}

// 중심 (px, py), 방향 (ux, uy) 기준 지역 좌표 (u: 진행, v: 수직)로 모양을 판정해 칸을 모은다.
function stamp(out, px, py, ux, uy, reach, test) {
  const x0 = Math.floor(px - reach), x1 = Math.ceil(px + reach);
  const y0 = Math.floor(py - reach), y1 = Math.ceil(py + reach);
  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) {
      const dx = x + 0.5 - px, dy = y + 0.5 - py;
      const u = dx * ux + dy * uy;
      const v = -dx * uy + dy * ux;
      const shade = test(u, v);
      if (shade) {
        const k = x + ',' + y;
        if (!out[k] || shade > out[k]) out[k] = shade;
      }
    }
  }
}

function paintCells(ctx, cells, colors, outline) {
  const keys = Object.keys(cells);
  if (outline) {
    ctx.fillStyle = outline;
    for (let i = 0; i < keys.length; i++) {
      const p = keys[i].split(',');
      const x = +p[0], y = +p[1];
      const around = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1]];
      for (let j = 0; j < around.length; j++) {
        if (!cells[(x + around[j][0]) + ',' + (y + around[j][1])]) ctx.fillRect(x + around[j][0], y + around[j][1], 1, 1);
      }
    }
  }
  for (let i = 0; i < keys.length; i++) {
    const p = keys[i].split(',');
    ctx.fillStyle = colors[cells[keys[i]] - 1];
    ctx.fillRect(+p[0], +p[1], 1, 1);
  }
}

// 룬 고리: 반지름 r(무대 좌표) 위에 룬을 돌려 찍고, gapAngles 주변은 비워 둔다.
function drawRuneBand(ctx, r, step, color, gapAngles, gapWidth) {
  const rc = r / 2;
  const count = Math.floor((Math.PI * 2 * rc) / step);
  const cells = {};
  for (let i = 0; i < count; i++) {
    const a = (i / count) * Math.PI * 2 - Math.PI / 2;
    let skip = false;
    for (let g = 0; g < gapAngles.length; g++) {
      let d = Math.abs(a - gapAngles[g]) % (Math.PI * 2);
      if (d > Math.PI) d = Math.PI * 2 - d;
      if (d * rc < gapWidth) skip = true;
    }
    if (skip) continue;
    const rune = RUNES[(i * 7 + 3) % RUNES.length];
    const px = HALF + Math.cos(a) * rc, py = HALF + Math.sin(a) * rc;
    // u: 접선(읽는 방향), v: 안쪽(룬의 아래쪽).
    stamp(cells, px, py, -Math.sin(a), Math.cos(a), 4, (u, v) => {
      const col = Math.round(u + 2), row = Math.round(-v + 2);
      if (col < 0 || col > 4 || row < 0 || row > 4) return 0;
      return rune[4 - row][col] === '#' ? 1 : 0;
    });
  }
  paintCells(ctx, cells, [color]);
}

// 고리 위의 작은 메달(둥근 테 + 가운데 점).
function drawMedallion(ctx, a, r, ring, fill) {
  const cx = HALF + Math.cos(a) * (r / 2), cy = HALF + Math.sin(a) * (r / 2);
  for (let y = -6; y <= 6; y++) {
    for (let x = -6; x <= 6; x++) {
      const d = Math.hypot(x + 0.5, y + 0.5);
      if (d > 6) continue;
      ctx.fillStyle = d > 4.6 ? ring : d < 1.6 ? ring : fill;
      ctx.fillRect(Math.floor(cx) + x, Math.floor(cy) + y, 1, 1);
    }
  }
}

const RUNE_THEME = {
  sealed: { rune: '#27323a', ring: '#3a454d', fill: '#0b1116' },
  open: { rune: '#2f4744', ring: '#5c5236', fill: '#0d0b07' },
  complete: { rune: '#6b5a2c', ring: '#a08443', fill: '#1a1405' },
};

// 서약진 바깥의 룬 고리와 안쪽 룬 고리, 인장 사이의 메달.
export function PixelRuneCircle({ state, socketAngles }) {
  const theme = RUNE_THEME[state] || RUNE_THEME.open;
  const ref = useCanvasDraw(ctx => {
    const between = socketAngles.map(a => a + Math.PI / socketAngles.length);
    drawRuneBand(ctx, 276, 11, theme.rune, between, 9);
    drawRuneBand(ctx, 118, 10, theme.rune, [], 0);
    between.forEach(a => drawMedallion(ctx, a, 276, theme.ring, theme.fill));
  }, state);
  return <canvas ref={ref} className="contract-sigil-canvas contract-runes" width={CELLS} height={CELLS} aria-hidden="true" />;
}

// 사슬 한 줄: 납작한 고리와 옆으로 선 고리를 번갈아 이어 붙인다.
// opts로 진행도(progress: 0..1), 양 끝 동시 생성(fromEnds), 횡진동(amp, freq, phase, time)을 받아 뻗어나가거나 출렁이는 사슬을 그린다.
function addChain(cells, x1, y1, x2, y2, opts) {
  const ax = x1 / 2, ay = y1 / 2, bx = x2 / 2, by = y2 / 2;
  const len = Math.hypot(bx - ax, by - ay);
  if (!len) return;
  const ux = (bx - ax) / len, uy = (by - ay) / len;
  const nx = -uy, ny = ux;
  const step = 6;
  const n = Math.max(1, Math.round(len / step));
  const progress = opts && opts.progress !== undefined ? opts.progress : 1;
  const fromEnds = !!(opts && opts.fromEnds);
  const amp = opts && opts.amp ? opts.amp : 0;
  const freq = opts && opts.freq ? opts.freq : 24;
  const phase = opts && opts.phase ? opts.phase : 0;
  const time = opts && opts.time ? opts.time : 0;
  const clamped = Math.max(0, Math.min(1, progress));
  if (clamped <= 0) return;
  const maxIndex = Math.floor(n * clamped);
  const halfReach = Math.floor((n / 2) * clamped);
  for (let i = 0; i <= n; i++) {
    if (fromEnds) {
      if (clamped < 1 && i > halfReach && n - i > halfReach) continue;
    } else if (i > maxIndex) {
      break;
    }
    const t = i / n;
    let px = ax + (bx - ax) * t;
    let py = ay + (by - ay) * t;
    if (amp > 0.04) {
      // 양 끝 고정점(t=0,1)은 0이고 중앙이 가장 크게 흔들리는 기본 진동 + 2차 고조파.
      const env = Math.sin(Math.PI * t);
      const wave = Math.sin(time * freq + phase) * env
        + 0.32 * Math.sin(time * freq * 1.73 + phase * 1.4) * Math.sin(Math.PI * 2 * t);
      const off = wave * amp;
      px += nx * off;
      py += ny * off;
    }
    if (i % 2 === 0) {
      stamp(cells, px, py, ux, uy, 6, (u, v) => {
        const outer = (u / 4.6) * (u / 4.6) + (v / 3) * (v / 3);
        const inner = (u / 2.6) * (u / 2.6) + (v / 1.1) * (v / 1.1);
        if (outer > 1 || inner <= 1) return 0;
        return v < -0.6 ? 3 : 2;
      });
    } else {
      stamp(cells, px, py, ux, uy, 6, (u, v) => {
        if (Math.abs(u) > 4.8 || Math.abs(v) > 1) return 0;
        return v < 0 ? 3 : 1;
      });
    }
  }
}

// 봉인 사슬: 핵에서 각 인장 가장자리까지 어둡게 뻗고, 핵만 X자로 감는다. 배경 쪽으로 누른 단색 회색.
// 핵(156px)과 인장(72px)은 CSS 픽셀 고정에 화면별 scale이 붙고 무대는 화면 크기를 따라가므로,
// 실제 그려진 크기를 무대 좌표로 바꿔(fit) 사슬 길이를 육각형 가장자리에 맞춘다.
const CORE_HEX_R = 78;
const SOCKET_HEX_R = 36;

function cssScale(el) {
  if (!el) return 1;
  const v = parseFloat(window.getComputedStyle(el).scale);
  return Number.isFinite(v) && v > 0 ? v : 1;
}

function useStageFit(ref) {
  const [fit, setFit] = useState({ core: 1, socket: 1 });
  useEffect(() => {
    const canvas = ref.current;
    const stage = canvas && canvas.parentElement;
    if (!stage) return undefined;
    const measure = () => {
      const px = canvas.clientWidth;
      if (!px) return;
      const perUnit = STAGE / px;
      const core = Math.round(cssScale(stage.querySelector('.contract-core')) * perUnit * 100) / 100;
      const socket = Math.round(cssScale(stage.querySelector('.contract-socket-anchor')) * perUnit * 100) / 100;
      setFit(prev => (prev.core === core && prev.socket === socket ? prev : { core, socket }));
    };
    measure();
    if (typeof ResizeObserver === 'undefined') {
      window.addEventListener('resize', measure);
      return () => window.removeEventListener('resize', measure);
    }
    const observer = new ResizeObserver(measure);
    observer.observe(canvas);
    return () => observer.disconnect();
  }, [ref]);
  return fit;
}

// 점 (px, py)에서 선분 (x1, y1)-(x2, y2)까지의 최단 거리.
function distToSegment(px, py, x1, y1, x2, y2) {
  const dx = x2 - x1, dy = y2 - y1;
  const lenSq = dx * dx + dy * dy;
  if (!lenSq) return Math.hypot(px - x1, py - y1);
  const t = Math.max(0, Math.min(1, ((px - x1) * dx + (py - y1) * dy) / lenSq));
  return Math.hypot(px - (x1 + dx * t), py - (y1 + dy * t));
}

function makePhysicsList(count, baseFreq, freqSpread, dampBase) {
  const list = [];
  for (let i = 0; i < count; i++) {
    list.push({
      amp: 0,
      phase: Math.random() * Math.PI * 2,
      freq: baseFreq + Math.random() * freqSpread,
      damp: dampBase + Math.random() * 1.2,
    });
  }
  return list;
}

const CORE_CHAIN_START = 0.08;
const CORE_CHAIN_DUR = 0.26;
const LOCK_SLAM_TIME = 0.34;
const LOCK_BURST_DUR = 0.28;
const SPOKE_CHAIN_START = 0.38;
const SPOKE_CHAIN_STAGGER = 0.03;
const SPOKE_CHAIN_DUR = 0.28;

// 자물쇠가 잠기는 순간 가운뎃점에서 퍼지는 픽셀 충격파와 불꽃.
function drawLockBurst(ctx, cx, cy, bt, angles) {
  if (bt < 0 || bt >= 1) return;
  const mx = Math.round(cx / 2), my = Math.round(cy / 2);
  const ease = 1 - (1 - bt) * (1 - bt);

  // 잠금 직후 짧은 십자 섬광.
  if (bt < 0.36) {
    const arm = Math.round(14 + (bt / 0.36) * 8);
    ctx.fillStyle = bt < 0.16 ? '#eef6fa' : '#9fb3be';
    ctx.fillRect(mx - arm, my, arm * 2 + 1, 1);
    ctx.fillRect(mx, my - arm, 1, arm * 2 + 1);
  }

  // 자물쇠 바깥으로 퍼지는 픽셀 충격파 고리.
  const ringR = 11 + ease * 22;
  const segs = 24;
  ctx.fillStyle = bt < 0.45 ? '#d8e6ed' : bt < 0.75 ? '#8ca0ab' : '#4a5a63';
  for (let i = 0; i < segs; i++) {
    if (bt > 0.55 && i % 2 === 1) continue;
    const a = (i / segs) * Math.PI * 2;
    ctx.fillRect(Math.round(mx + Math.cos(a) * ringR), Math.round(my + Math.sin(a) * ringR), 1, 1);
  }

  // 6개 사슬 방향을 따라 튕겨 나가는 픽셀 불꽃.
  const sparkR = 12 + ease * 20;
  const sparkSize = bt < 0.45 ? 2 : 1;
  ctx.fillStyle = bt < 0.4 ? '#f0f7fa' : '#9cb0ba';
  for (let i = 0; i < angles.length; i++) {
    for (let dir = -1; dir <= 1; dir += 2) {
      const a = angles[i] + (dir < 0 ? Math.PI : 0);
      const sx = Math.round(mx + Math.cos(a) * sparkR);
      const sy = Math.round(my + Math.sin(a) * sparkR);
      ctx.fillRect(sx, sy, sparkSize, sparkSize);
    }
  }
}

export function PixelSealChains({ center, sockets, rattle }) {
  // 핵을 감는 사슬 3줄: 서로 약 60° 간격에 무작위로 흔든 각도. 마운트마다 한 번만 정한다.
  const coreAngles = useMemo(() => {
    const base = Math.random() * Math.PI;
    return [0, 1, 2].map(i => base + (i * Math.PI) / 3 + (Math.random() - 0.5) * 0.4);
  }, []);
  const fitRef = useRef(null);
  const canvasRef = useRef(null);
  const fit = useStageFit(fitRef);
  const stateRef = useRef({
    introStart: 0,
    coreLocked: false,
    introDone: false,
    spokes: makePhysicsList(sockets.length, 21, 7, 4.3),
    core: makePhysicsList(coreAngles.length, 29, 8, 5.2),
    raf: 0,
    fit: { core: 1, socket: 1 },
  });
  stateRef.current.fit = fit;

  const startLoopRef = useRef(null);

  useEffect(() => {
    const reduced = typeof window !== 'undefined' && window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const st = stateRef.current;
    st.introStart = reduced ? -10000 : performance.now();
    st.coreLocked = reduced;
    st.introDone = reduced;
    st.spokes.forEach(p => { p.latched = reduced; });

    const spokeAllEnd = SPOKE_CHAIN_START + Math.max(0, sockets.length - 1) * SPOKE_CHAIN_STAGGER + SPOKE_CHAIN_DUR;

    const drawFrame = now => {
      const canvas = canvasRef.current;
      if (!canvas) { st.raf = 0; return; }
      const ctx = canvas.getContext('2d');
      ctx.clearRect(0, 0, CELLS, CELLS);

      const curFit = st.fit;
      const cx = center[0], cy = center[1];
      const coreR = CORE_HEX_R * curFit.core, socketR = SOCKET_HEX_R * curFit.socket;
      const elapsed = (now - st.introStart) / 1000;

      // 0.34초 시점(핵 사슬 3줄이 6개 끝점에서 중앙으로 모이는 순간)에 자물쇠가 쿵 잠기며 중앙 사슬에 반동 충격을 준다.
      if (!st.coreLocked && elapsed >= LOCK_SLAM_TIME) {
        st.coreLocked = true;
        st.core.forEach(p => { p.amp = Math.max(p.amp, 1.6 + Math.random() * 1.0); p.phase = Math.random() * Math.PI * 2; p.hitAt = LOCK_SLAM_TIME; });
      }
      if (!st.introDone && elapsed >= spokeAllEnd) {
        st.introDone = true;
      }

      const spokes = {};
      const core = {};
      const burstT = reduced ? 1 : (elapsed - LOCK_SLAM_TIME) / LOCK_BURST_DUR;
      let active = !st.introDone || (burstT >= 0 && burstT < 1);

      // 자물쇠가 잠긴 뒤(0.38초~) 핵에서 바깥 여섯 개 인장으로 사슬이 뻗어 나간다.
      sockets.forEach((s, i) => {
        const dx = s.x - cx, dy = s.y - cy;
        const d = Math.hypot(dx, dy);
        const from = coreR + 2, to = d - socketR - 4;
        if (to <= from) return;
        const start = SPOKE_CHAIN_START + i * SPOKE_CHAIN_STAGGER;
        const end = start + SPOKE_CHAIN_DUR;
        const p = st.introDone ? 1 : Math.max(0, Math.min(1, (elapsed - start) / SPOKE_CHAIN_DUR));
        const phys = st.spokes[i];
        if (!phys.latched && elapsed >= end) {
          phys.latched = true;
          phys.amp = Math.max(phys.amp, 1.8 + Math.random() * 1.1);
          phys.phase = Math.random() * Math.PI * 2;
          phys.hitAt = end;
        }
        const amp = phys.amp * Math.exp(-phys.damp * Math.max(0, elapsed - (phys.hitAt || 0)));
        if (amp > 0.05) active = true;
        addChain(spokes, cx + (dx / d) * from, cy + (dy / d) * from, cx + (dx / d) * to, cy + (dy / d) * to, {
          progress: p,
          amp,
          freq: phys.freq,
          phase: phys.phase,
          time: elapsed,
        });
      });

      // 핵 육각형(꼭짓점이 위아래)의 가장자리를 사슬 두께 정도만 살짝 넘기도록 끝점 반지름을 잡는다.
      // 3줄의 6개 끝점에서 동시에 생성되어 가운뎃점으로 모이며, 도착 시점에 자물쇠가 잠긴다.
      const coreP = st.coreLocked ? 1 : Math.max(0, Math.min(1, (elapsed - CORE_CHAIN_START) / CORE_CHAIN_DUR));
      coreAngles.forEach((a, i) => {
        const delta = ((((a + Math.PI / 6) % (Math.PI / 3)) + Math.PI / 3) % (Math.PI / 3)) - Math.PI / 6;
        const r = (coreR * Math.cos(Math.PI / 6)) / Math.cos(delta) - 4;
        const phys = st.core[i];
        const amp = phys.amp * Math.exp(-phys.damp * Math.max(0, elapsed - (phys.hitAt || 0)));
        if (amp > 0.05) active = true;
        addChain(core, cx - Math.cos(a) * r, cy - Math.sin(a) * r, cx + Math.cos(a) * r, cy + Math.sin(a) * r, {
          progress: coreP,
          fromEnds: true,
          amp,
          freq: phys.freq,
          phase: phys.phase,
          time: elapsed,
        });
      });

      paintCells(ctx, spokes, ['#2c3135', '#3a4044', '#4b5257'], '#0b0f12');
      paintCells(ctx, core, ['#454c51', '#5c6469', '#7b8388'], '#0b0f12');
      if (burstT >= 0 && burstT < 1) drawLockBurst(ctx, cx, cy, burstT, coreAngles);

      if (active) {
        st.raf = requestAnimationFrame(drawFrame);
      } else {
        st.raf = 0;
        st.spokes.forEach(p => { p.amp = 0; });
        st.core.forEach(p => { p.amp = 0; });
      }
    };

    startLoopRef.current = () => {
      if (!st.raf) st.raf = requestAnimationFrame(drawFrame);
    };

    if (st.introDone) {
      drawFrame(performance.now());
    } else {
      st.core.forEach(p => { p.hitAt = LOCK_SLAM_TIME; });
      st.raf = requestAnimationFrame(drawFrame);
    }

    return () => {
      if (st.raf) cancelAnimationFrame(st.raf);
      st.raf = 0;
    };
  }, [center, sockets, coreAngles]);

  // fit 변경 시 정지 상태면 즉시 다시 그린다.
  useEffect(() => {
    if (startLoopRef.current) startLoopRef.current();
  }, [fit]);

  // 클릭 시 클릭 지점과의 거리에 따라 각 사슬에 서로 다른 진폭/위상 충격을 준다.
  useEffect(() => {
    if (!rattle || !rattle.seq) return;
    const reduced = typeof window !== 'undefined' && window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduced) return;
    const st = stateRef.current;
    const now = performance.now();
    const hitTime = (now - st.introStart) / 1000;
    const cx = center[0], cy = center[1];
    const curFit = st.fit;
    const coreR = CORE_HEX_R * curFit.core, socketR = SOCKET_HEX_R * curFit.socket;
    const nearCore = Math.hypot(rattle.x - cx, rattle.y - cy) < coreR + 24;

    st.spokes.forEach((phys, i) => {
      const s = sockets[i];
      const dx = s.x - cx, dy = s.y - cy;
      const d = Math.hypot(dx, dy);
      const from = coreR + 2, to = d - socketR - 4;
      const dist = distToSegment(rattle.x, rattle.y, cx + (dx / d) * from, cy + (dy / d) * from, cx + (dx / d) * to, cy + (dy / d) * to);
      const direct = Math.max(0, 1 - dist / 150);
      const base = nearCore ? 2.8 : 1.3;
      phys.amp = base + direct * 3.2 + Math.random() * 1.1;
      phys.phase = Math.random() * Math.PI * 2;
      phys.freq = 20 + Math.random() * 8;
      phys.hitAt = hitTime;
    });

    st.core.forEach((phys, i) => {
      const a = coreAngles[i];
      const delta = ((((a + Math.PI / 6) % (Math.PI / 3)) + Math.PI / 3) % (Math.PI / 3)) - Math.PI / 6;
      const r = (coreR * Math.cos(Math.PI / 6)) / Math.cos(delta) - 4;
      const dist = distToSegment(rattle.x, rattle.y, cx - Math.cos(a) * r, cy - Math.sin(a) * r, cx + Math.cos(a) * r, cy + Math.sin(a) * r);
      const direct = Math.max(0, 1 - dist / 110);
      const base = nearCore ? 2.4 : 0.9;
      phys.amp = base + direct * 2.4 + Math.random() * 0.8;
      phys.phase = Math.random() * Math.PI * 2;
      phys.freq = 28 + Math.random() * 9;
      phys.hitAt = hitTime;
    });

    st.coreLocked = true;
    st.introDone = true;
    st.spokes.forEach(p => { p.latched = true; });
    if (startLoopRef.current) startLoopRef.current();
  }, [rattle, center, sockets, coreAngles]);

  const setRefs = el => { canvasRef.current = el; fitRef.current = el; };
  return <canvas ref={setRefs} className="contract-sigil-canvas contract-chains" width={CELLS} height={CELLS} aria-hidden="true" />;
}

// 모서리 장식(액자): 왼쪽 위 기준으로 그리고, CSS로 뒤집어 네 모서리에 둔다. 96×96칸.
const CORNER = 96;
const CORNER_COLOR = { line: '#5c5338', arc: '#463f2c', ray: '#a8986a', core: '#e2d6aa', spark: '#837556' };

function cornerLine(ctx, x0, y0, x1, y1, dash) {
  const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0));
  for (let i = 0; i <= n; i++) {
    if (dash && i % (dash[0] + dash[1]) >= dash[0]) continue;
    ctx.fillRect(Math.round(x0 + ((x1 - x0) * i) / n), Math.round(y0 + ((y1 - y0) * i) / n), 1, 1);
  }
}

function cornerArc(ctx, cx, cy, r, from, to, dash) {
  const seen = {};
  const steps = Math.ceil(r * (to - from) * 1.5);
  let index = 0;
  for (let i = 0; i <= steps; i++) {
    const a = from + ((to - from) * i) / steps;
    const x = Math.round(cx + Math.cos(a) * r), y = Math.round(cy + Math.sin(a) * r);
    const k = x + ',' + y;
    if (seen[k]) continue;
    seen[k] = true;
    if (!dash || index % (dash[0] + dash[1]) < dash[0]) ctx.fillRect(x, y, 1, 1);
    index++;
  }
}

function cornerDiamond(ctx, x, y, r) {
  for (let dy = -r; dy <= r; dy++) {
    const w = r - Math.abs(dy);
    ctx.fillRect(x - w, y + dy, w * 2 + 1, 1);
  }
}

function cornerStar(ctx, x, y, long, short) {
  ctx.fillStyle = CORNER_COLOR.ray;
  for (let i = 1; i <= long; i++) {
    const w = i < long / 2 ? 1 : 0;
    ctx.fillRect(x - w, y - i, w * 2 + 1, 1);
    ctx.fillRect(x - w, y + i, w * 2 + 1, 1);
    ctx.fillRect(x - i, y - w, 1, w * 2 + 1);
    ctx.fillRect(x + i, y - w, 1, w * 2 + 1);
  }
  for (let i = 1; i <= short; i++) {
    ctx.fillRect(x - i, y - i, 1, 1);
    ctx.fillRect(x + i, y - i, 1, 1);
    ctx.fillRect(x - i, y + i, 1, 1);
    ctx.fillRect(x + i, y + i, 1, 1);
  }
  ctx.fillStyle = CORNER_COLOR.core;
  ctx.fillRect(x - 1, y - 1, 3, 3);
  ctx.fillRect(x, y - 3, 1, 7);
  ctx.fillRect(x - 3, y, 7, 1);
}

function cornerSpark(ctx, x, y) {
  ctx.fillStyle = CORNER_COLOR.spark;
  ctx.fillRect(x, y - 2, 1, 5);
  ctx.fillRect(x - 2, y, 5, 1);
}

function drawCorner(ctx) {
  const q = Math.PI / 2;
  ctx.fillStyle = CORNER_COLOR.line;
  cornerLine(ctx, 3, 3, 74, 3);
  cornerLine(ctx, 3, 3, 3, 74);
  cornerLine(ctx, 7, 7, 52, 7);
  cornerLine(ctx, 7, 7, 7, 52);
  cornerLine(ctx, 76, 3, 86, 3, [1, 2]);
  cornerLine(ctx, 3, 76, 3, 86, [1, 2]);
  cornerArc(ctx, 74, 7, 4, -q, q);
  cornerArc(ctx, 7, 74, 4, 0, Math.PI);
  cornerDiamond(ctx, 52, 7, 1);
  cornerDiamond(ctx, 7, 52, 1);
  ctx.fillStyle = CORNER_COLOR.arc;
  cornerArc(ctx, 17, 17, 30, 0, q);
  cornerArc(ctx, 17, 17, 38, 0.05, q - 0.05, [3, 2]);
  cornerArc(ctx, 17, 17, 46, 0.12, q - 0.12, [1, 3]);
  ctx.fillStyle = CORNER_COLOR.line;
  cornerLine(ctx, 21, 21, 44, 44);
  cornerLine(ctx, 44, 44, 58, 40);
  cornerLine(ctx, 44, 44, 40, 58);
  cornerDiamond(ctx, 44, 44, 2);
  cornerDiamond(ctx, 58, 40, 1);
  cornerDiamond(ctx, 40, 58, 1);
  cornerStar(ctx, 17, 17, 12, 5);
  cornerSpark(ctx, 84, 10);
  cornerSpark(ctx, 10, 84);
}

export function PixelCornerFrame() {
  const refs = [useRef(null), useRef(null), useRef(null), useRef(null)];
  useEffect(() => {
    refs.forEach(r => {
      if (!r.current) return;
      const ctx = r.current.getContext('2d');
      ctx.clearRect(0, 0, CORNER, CORNER);
      drawCorner(ctx);
    });
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const corners = ['tl', 'tr', 'bl', 'br'];
  return (
    <>
      {corners.map((c, i) => (
        <canvas key={c} ref={refs[i]} className={`contract-corner is-${c}`} width={CORNER} height={CORNER} aria-hidden="true" />
      ))}
    </>
  );
}

export const SIGIL_STAGE = STAGE;
