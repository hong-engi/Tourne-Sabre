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
function addChain(cells, x1, y1, x2, y2) {
  const ax = x1 / 2, ay = y1 / 2, bx = x2 / 2, by = y2 / 2;
  const len = Math.hypot(bx - ax, by - ay);
  const ux = (bx - ax) / len, uy = (by - ay) / len;
  const step = 6;
  const n = Math.max(1, Math.round(len / step));
  for (let i = 0; i <= n; i++) {
    const px = ax + (bx - ax) * (i / n), py = ay + (by - ay) * (i / n);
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

export function PixelSealChains({ center, sockets }) {
  // 핵을 감는 사슬 3줄: 서로 약 60° 간격에 무작위로 흔든 각도. 마운트마다 한 번만 정한다.
  const coreAngles = useMemo(() => {
    const base = Math.random() * Math.PI;
    return [0, 1, 2].map(i => base + (i * Math.PI) / 3 + (Math.random() - 0.5) * 0.4);
  }, []);
  const fitRef = useRef(null);
  const fit = useStageFit(fitRef);
  const ref = useCanvasDraw(ctx => {
    const spokes = {};
    const core = {};
    const cx = center[0], cy = center[1];
    const coreR = CORE_HEX_R * fit.core, socketR = SOCKET_HEX_R * fit.socket;
    sockets.forEach(s => {
      const dx = s.x - cx, dy = s.y - cy;
      const d = Math.hypot(dx, dy);
      const from = coreR + 2, to = d - socketR - 4;
      if (to <= from) return;
      addChain(spokes, cx + (dx / d) * from, cy + (dy / d) * from, cx + (dx / d) * to, cy + (dy / d) * to);
    });
    // 핵 육각형(꼭짓점이 위아래)의 가장자리까지 뻗는다. 변이 중앙에서 먼 만큼 길이가 달라진다.
    coreAngles.forEach(a => {
      const delta = ((((a + Math.PI / 6) % (Math.PI / 3)) + Math.PI / 3) % (Math.PI / 3)) - Math.PI / 6;
      const r = (coreR * Math.cos(Math.PI / 6)) / Math.cos(delta) + 6 * fit.core;
      addChain(core, cx - Math.cos(a) * r, cy - Math.sin(a) * r, cx + Math.cos(a) * r, cy + Math.sin(a) * r);
    });
    paintCells(ctx, spokes, ['#2c3135', '#3a4044', '#4b5257'], '#0b0f12');
    paintCells(ctx, core, ['#454c51', '#5c6469', '#7b8388'], '#0b0f12');
  }, `chains:${fit.core}:${fit.socket}`);
  const setRefs = el => { ref.current = el; fitRef.current = el; };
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
