import React, { useEffect, useRef } from 'react';

// 성흔 창의 픽셀 연결선과 픽셀 원형 노드. 배경 밤하늘과 같은 3px 격자를 쓴다.
const PIXEL = 3;
const VIEW_W = 1000;
const VIEW_H = 620;

function plotLine(ctx, x0, y0, x1, y1, thick, dash) {
  const dx = Math.abs(x1 - x0), dy = Math.abs(y1 - y0);
  const sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1;
  const steep = dy > dx;
  let err = dx - dy, x = x0, y = y0, step = 0;
  for (;;) {
    if (!dash || step % (dash[0] + dash[1]) < dash[0]) {
      ctx.fillRect(x, y, 1, 1);
      if (thick) ctx.fillRect(steep ? x + 1 : x, steep ? y : y + 1, 1, 1);
    }
    if (x === x1 && y === y1) break;
    const e2 = err * 2;
    if (e2 > -dy) { err -= dy; x += sx; }
    if (e2 < dx) { err += dx; y += sy; }
    step++;
  }
}

function plotRing(ctx, cx, cy, rx, ry, dash, part) {
  const steps = Math.ceil(Math.PI * 2 * Math.max(rx, ry) * (part == null ? 1 : part));
  const seen = {};
  let index = 0;
  for (let i = 0; i < steps; i++) {
    const a = (i / Math.ceil(Math.PI * 2 * Math.max(rx, ry))) * Math.PI * 2 - Math.PI / 2;
    const x = Math.round(cx + Math.cos(a) * rx), y = Math.round(cy + Math.sin(a) * ry);
    const key = x + ',' + y;
    if (seen[key]) continue;
    seen[key] = true;
    if (!dash || index % (dash[0] + dash[1]) < dash[0]) ctx.fillRect(x, y, 1, 1);
    index++;
  }
}

// lines: { x1, y1, x2, y2, color, thick, dash, alpha }, rings: { cx, cy, r, color, dash } — 좌표는 1000×620 기준.
// delay·dur(ms)가 있으면 처음 그릴 때 그 시간에 맞춰 선을 시작점부터 이어 그린다.
// portrait면 판을 눕혀 (x, y) → (620 - y, x), 620×1000 기준으로 그린다.
export function PixelLinks({ lines, rings, portrait, viewW = VIEW_W, viewH = VIEW_H }) {
  const canvasRef = useRef(null);
  const sizeRef = useRef(null);
  const key = JSON.stringify([lines, rings, !!portrait, viewW, viewH]);
  const dataRef = useRef({ lines, rings, portrait, viewW, viewH });
  dataRef.current = { lines, rings, portrait, viewW, viewH };
  const revealRef = useRef(null);

  const draw = () => {
    const canvas = canvasRef.current;
    if (!canvas || !canvas.width) return;
    const ctx = canvas.getContext('2d');
    const w = canvas.width, h = canvas.height;
    const data = dataRef.current;
    const turned = !!data.portrait;
    const baseW = data.viewW || VIEW_W;
    const baseH = data.viewH || VIEW_H;
    const vw = turned ? baseH : baseW, vh = turned ? baseW : baseH;
    const px = (x, y) => Math.round(((turned ? baseH - y : x) / vw) * (w - 1));
    const py = (x, y) => Math.round(((turned ? x : y) / vh) * (h - 1));
    ctx.clearRect(0, 0, w, h);
    const elapsed = revealRef.current == null ? Infinity : performance.now() - revealRef.current;
    const partOf = item => (item.delay == null ? 1 : Math.max(0, Math.min(1, (elapsed - item.delay) / (item.dur || 1))));
    (data.rings || []).forEach(r => {
      const part = partOf(r);
      if (part <= 0) return;
      ctx.globalAlpha = r.alpha == null ? 1 : r.alpha;
      ctx.fillStyle = r.color;
      plotRing(ctx, px(r.cx, r.cy), py(r.cx, r.cy), (r.r / vw) * (w - 1), (r.r / vh) * (h - 1), r.dash, part);
    });
    (data.lines || []).forEach(l => {
      const part = partOf(l);
      if (part <= 0) return;
      ctx.globalAlpha = l.alpha == null ? 1 : l.alpha;
      ctx.fillStyle = l.color;
      const x0 = px(l.x1, l.y1), y0 = py(l.x1, l.y1), x1 = px(l.x2, l.y2), y1 = py(l.x2, l.y2);
      plotLine(ctx, x0, y0, Math.round(x0 + (x1 - x0) * part), Math.round(y0 + (y1 - y0) * part), l.thick, l.dash);
    });
    ctx.globalAlpha = 1;
  };

  useEffect(() => {
    const canvas = canvasRef.current;
    const host = canvas && canvas.parentElement;
    if (!host) return undefined;
    const resize = () => {
      const w = Math.max(1, Math.ceil(host.clientWidth / PIXEL));
      const h = Math.max(1, Math.ceil(host.clientHeight / PIXEL));
      if (sizeRef.current === w + 'x' + h) return;
      sizeRef.current = w + 'x' + h;
      canvas.width = w;
      canvas.height = h;
      draw();
    };
    const items = (dataRef.current.lines || []).concat(dataRef.current.rings || []);
    const end = items.reduce((m, it) => (it.delay == null ? m : Math.max(m, it.delay + (it.dur || 0))), 0);
    const still = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (end > 0 && !still) revealRef.current = performance.now();
    resize();
    const observer = new ResizeObserver(resize);
    observer.observe(host);
    let frame = 0;
    if (end > 0 && !still) {
      let last = 0;
      const tick = now => {
        if (now - revealRef.current > end) {
          revealRef.current = null;
          draw();
          return;
        }
        frame = requestAnimationFrame(tick);
        if (now - last < 1000 / 30) return;
        last = now;
        draw();
      };
      frame = requestAnimationFrame(tick);
    }
    return () => {
      observer.disconnect();
      cancelAnimationFrame(frame);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(draw, [key]);

  return <canvas ref={canvasRef} className="pixel-links" aria-hidden="true" />;
}

const discCache = {};

// 칸 하나가 2px인 픽셀 원. 바깥부터 후광(선택 표시)·테두리 두 겹·안쪽 채움으로 나눈다.
function discPaths(cells) {
  if (discCache[cells]) return discCache[cells];
  const c = cells / 2, r = cells / 2 - 1;
  const paths = { halo: '', ring: '', ring2: '', fill: '' };
  for (let y = 0; y < cells; y++) {
    for (let x = 0; x < cells; x++) {
      const d = Math.hypot(x + 0.5 - c, y + 0.5 - c);
      const layer = d > r + 1 ? null : d > r ? 'halo' : d > r - 1 ? 'ring' : d > r - 2 ? 'ring2' : 'fill';
      if (layer) paths[layer] += `M${x} ${y}h1v1h-1z`;
    }
  }
  discCache[cells] = paths;
  return paths;
}

const hexCache = {};

// 꼭짓점이 위아래로 선 픽셀 육각형. 층 구성과 CSS 클래스는 PixelDisc와 같다.
function hexPaths(cells) {
  if (hexCache[cells]) return hexCache[cells];
  const c = cells / 2, r = cells / 2 - 1, k = Math.sqrt(3);
  const paths = { halo: '', ring: '', ring2: '', fill: '' };
  for (let y = 0; y < cells; y++) {
    for (let x = 0; x < cells; x++) {
      const dx = Math.abs(x + 0.5 - c), dy = Math.abs(y + 0.5 - c);
      const d = Math.max((dx * 2) / k, dy + dx / k);
      const layer = d > r + 1 ? null : d > r ? 'halo' : d > r - 1 ? 'ring' : d > r - 2 ? 'ring2' : 'fill';
      if (layer) paths[layer] += `M${x} ${y}h1v1h-1z`;
    }
  }
  hexCache[cells] = paths;
  return paths;
}

export function PixelHex({ size }) {
  const cells = Math.round(size / 2);
  const paths = hexPaths(cells);
  return (
    <svg className="pixel-disc" width={size} height={size} viewBox={`0 0 ${cells} ${cells}`} aria-hidden="true" shapeRendering="crispEdges">
      <path d={paths.halo} className="pixel-disc-halo" />
      <path d={paths.ring} className="pixel-disc-ring" />
      <path d={paths.ring2} className="pixel-disc-ring2" />
      <path d={paths.fill} className="pixel-disc-fill" />
    </svg>
  );
}

const segCache = {};

// 테두리 두 겹을 12시부터 시계 방향으로 segments개의 호로 자른다. 경계 칸은 안쪽 채움으로 돌려 틈을 만들고,
// 칸마다 호 안에서의 진행률(t)을 남겨 강화 시 호가 순서대로 차오르게 한다.
function discSegments(cells, segments) {
  const key = `${cells}:${segments}`;
  if (segCache[key]) return segCache[key];
  const c = cells / 2, r = cells / 2 - 1, span = (Math.PI * 2) / segments;
  const out = { gap: '', pixels: [] };
  for (let y = 0; y < cells; y++) {
    for (let x = 0; x < cells; x++) {
      const dx = x + 0.5 - c, dy = y + 0.5 - c;
      const d = Math.hypot(dx, dy);
      if (d > r || d <= r - 2) continue;
      let a = Math.atan2(dx, -dy);
      if (a < 0) a += Math.PI * 2;
      const seg = Math.min(segments - 1, Math.floor(a / span));
      const local = a - seg * span;
      if (Math.min(local, span - local) * d < 0.7) {
        out.gap += `M${x} ${y}h1v1h-1z`;
        continue;
      }
      out.pixels.push({ x, y, seg, outer: d > r - 1, t: local / span });
    }
  }
  segCache[key] = out;
  return out;
}

export function PixelDisc({ size, segments = 0, filled = 0, fillDuration = 0 }) {
  const cells = Math.round(size / 2);
  const paths = discPaths(cells);
  if (segments > 1) {
    const seg = discSegments(cells, segments);
    return (
      <svg className="pixel-disc is-segmented" width={size} height={size} viewBox={`0 0 ${cells} ${cells}`} aria-hidden="true" shapeRendering="crispEdges"
        style={fillDuration > 0 ? { '--seg-duration': `${fillDuration}ms` } : undefined}
      >
        <path d={paths.halo} className="pixel-disc-halo" />
        <path d={paths.fill} className="pixel-disc-fill" />
        <path d={seg.gap} className="pixel-disc-fill" />
        {seg.pixels.map((p, i) => {
          const filling = fillDuration > 0 && p.seg === filled - 1;
          return (
            <rect
              key={i}
              x={p.x}
              y={p.y}
              width="1"
              height="1"
              className={`pixel-disc-seg${p.outer ? '' : ' is-inner'}${p.seg < filled ? ' is-on' : ''}${filling ? ' is-filling' : ''}`}
              style={filling ? { '--seg-t': p.t } : undefined}
            />
          );
        })}
      </svg>
    );
  }
  return (
    <svg className="pixel-disc" width={size} height={size} viewBox={`0 0 ${cells} ${cells}`} aria-hidden="true" shapeRendering="crispEdges">
      <path d={paths.halo} className="pixel-disc-halo" />
      <path d={paths.ring} className="pixel-disc-ring" />
      <path d={paths.ring2} className="pixel-disc-ring2" />
      <path d={paths.fill} className="pixel-disc-fill" />
    </svg>
  );
}
