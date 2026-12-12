import React, { useEffect, useRef } from 'react';

// 성흔 창의 연결선과 원형 노드. 성흔 판(smooth)은 매끄러운 선과 원으로, 계약 판은 밤하늘과 같은 3px 픽셀 격자로 그린다.
const PIXEL = 3;
const VIEW_W = 1000;
const VIEW_H = 620;

// smooth 판(ctx.smoothShapes)에서는 칸 대신 매끄러운 선과 원으로 그린다. 좌표 단위는 그대로 칸이다.
function strokeShape(ctx, thick, dash, build) {
  ctx.strokeStyle = ctx.fillStyle;
  ctx.lineWidth = thick ? 1.1 : 0.7;
  ctx.lineCap = dash ? 'butt' : 'round';
  ctx.setLineDash(dash ? [dash[0] * 0.9, dash[1] * 1.1] : []);
  ctx.beginPath();
  build();
  ctx.stroke();
}

function plotLine(ctx, x0, y0, x1, y1, thick, dash) {
  if (ctx.smoothShapes) {
    strokeShape(ctx, thick, dash, () => { ctx.moveTo(x0 + 0.5, y0 + 0.5); ctx.lineTo(x1 + 0.5, y1 + 0.5); });
    return;
  }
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

function plotSparkCross(ctx, x, y, r, color, alpha) {
  ctx.globalAlpha = alpha;
  ctx.fillStyle = color;
  ctx.fillRect(x, y, 1, 1);
  for (let i = 1; i <= r; i++) {
    const a = alpha * (1 - (i - 0.3) / (r + 0.8));
    if (a <= 0.05) break;
    ctx.globalAlpha = a;
    ctx.fillRect(x - i, y, 1, 1);
    ctx.fillRect(x + i, y, 1, 1);
    ctx.fillRect(x, y - i, 1, 1);
    ctx.fillRect(x, y + i, 1, 1);
  }
}

function plotRing(ctx, cx, cy, rx, ry, dash, part) {
  if (ctx.smoothShapes) {
    const end = Math.PI * 2 * (part == null ? 1 : part);
    strokeShape(ctx, false, dash, () => ctx.ellipse(cx + 0.5, cy + 0.5, rx, ry, 0, -Math.PI / 2, end - Math.PI / 2));
    return;
  }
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

function easeOutCubic(t) {
  const k = 1 - Math.max(0, Math.min(1, t));
  return 1 - k * k * k;
}

// lines: { x1, y1, x2, y2, color, thick, dash, alpha, active, id }, rings: { cx, cy, r, color, dash } — 좌표는 1000×620 기준.
// delay·dur(ms)가 있으면 처음 그릴 때 그 시간에 맞춰 선을 시작점부터 이어 그린다.
// fxRef: { sweeps, bursts, orbs } (mutable ref) — 강화 선 점등, 파동, 오브 비행, 초기화 역순 소등 연출.
// idlePulse: true면 active 선 위로 은은한 성광 펄스가 주기적으로 흐른다.
// portrait면 판을 눕혀 (x, y) → (620 - y, x), 620×1000 기준으로 그린다.
export function PixelLinks({ lines, rings, portrait, viewW = VIEW_W, viewH = VIEW_H, fxRef = null, fxVersion = 0, idlePulse = false, smooth = false }) {
  const canvasRef = useRef(null);
  const sizeRef = useRef(null);
  const key = JSON.stringify([lines, rings, !!portrait, viewW, viewH, !!idlePulse]);
  const dataRef = useRef({ lines, rings, portrait, viewW, viewH, idlePulse, smooth });
  dataRef.current = { lines, rings, portrait, viewW, viewH, idlePulse, smooth };
  const cellsRef = useRef({ w: 1, h: 1 });
  const revealRef = useRef(null);
  const revealEndRef = useRef(0);
  const frameRef = useRef(0);

  const hasActiveFx = now => {
    const fx = fxRef && fxRef.current;
    if (!fx) return false;
    const alive = item => now < item.start + item.dur + 40;
    if (fx.sweeps && fx.sweeps.some(alive)) return true;
    if (fx.bursts && fx.bursts.some(alive)) return true;
    if (fx.orbs && fx.orbs.some(alive)) return true;
    return false;
  };

  const draw = nowArg => {
    const canvas = canvasRef.current;
    if (!canvas || !canvas.width) return;
    const now = nowArg == null ? performance.now() : nowArg;
    const ctx = canvas.getContext('2d');
    const data = dataRef.current;
    // smooth 판은 캔버스를 화면 해상도로 키우고, 그리기 좌표는 3px 칸 단위로 맞춘다.
    const { w, h } = data.smooth ? cellsRef.current : { w: canvas.width, h: canvas.height };
    ctx.setTransform(canvas.width / w, 0, 0, canvas.height / h, 0, 0);
    ctx.smoothShapes = !!data.smooth;
    const turned = !!data.portrait;
    const baseW = data.viewW || VIEW_W;
    const baseH = data.viewH || VIEW_H;
    const vw = turned ? baseH : baseW, vh = turned ? baseW : baseH;
    const px = (x, y) => Math.round(((turned ? baseH - y : x) / vw) * (w - 1));
    const py = (x, y) => Math.round(((turned ? x : y) / vh) * (h - 1));
    const sx = r => (r / vw) * (w - 1);
    const sy = r => (r / vh) * (h - 1);
    ctx.clearRect(0, 0, w, h);

    const elapsed = revealRef.current == null ? Infinity : now - revealRef.current;
    const partOf = item => (item.delay == null ? 1 : Math.max(0, Math.min(1, (elapsed - item.delay) / (item.dur || 1))));
    const fx = fxRef && fxRef.current;

    // 현재 upgrade/unlock 스윕이 진행 중인 선은 정적 선 대신 스윕이 점등 연출을 맡는다.
    const suppressedIds = {};
    if (fx && fx.sweeps) {
      fx.sweeps.forEach(s => {
        if ((s.kind === 'upgrade' || s.kind === 'unlock') && s.lineId && now < s.start + s.dur) {
          suppressedIds[s.lineId] = true;
        }
      });
    }

    (data.rings || []).forEach(r => {
      const part = partOf(r);
      if (part <= 0) return;
      ctx.globalAlpha = r.alpha == null ? 1 : r.alpha;
      ctx.fillStyle = r.color;
      plotRing(ctx, px(r.cx, r.cy), py(r.cx, r.cy), sx(r.r), sy(r.r), r.dash, part);
    });

    (data.lines || []).forEach((l, idx) => {
      if (l.id && suppressedIds[l.id]) return;
      const part = partOf(l);
      if (part <= 0) return;
      ctx.globalAlpha = l.alpha == null ? 1 : l.alpha;
      ctx.fillStyle = l.color;
      const x0 = px(l.x1, l.y1), y0 = py(l.x1, l.y1), x1 = px(l.x2, l.y2), y1 = py(l.x2, l.y2);
      const hx = data.smooth ? x0 + (x1 - x0) * part : Math.round(x0 + (x1 - x0) * part);
      const hy = data.smooth ? y0 + (y1 - y0) * part : Math.round(y0 + (y1 - y0) * part);
      // growDelay가 있는 굵은 선은 얇게 먼저 그려진 뒤 시작점부터 굵은 부분이 뻗어 나간다.
      const grow = l.thick && l.growDelay != null ? Math.max(0, Math.min(1, (elapsed - l.growDelay) / (l.growDur || 1))) : 1;
      if (grow >= 1) {
        plotLine(ctx, x0, y0, hx, hy, l.thick, l.dash);
      } else {
        const gx = data.smooth ? x0 + (hx - x0) * grow : Math.round(x0 + (hx - x0) * grow);
        const gy = data.smooth ? y0 + (hy - y0) * grow : Math.round(y0 + (hy - y0) * grow);
        if (grow > 0) plotLine(ctx, x0, y0, gx, gy, true, l.dash);
        plotLine(ctx, gx, gy, hx, hy, false, l.dash);
      }

      // Idle 성광 펄스: 활성 선 위를 1~2px 빛 알갱이가 뿌리→가지 끝으로 천천히 순환한다.
      if (data.idlePulse && l.active && part >= 1) {
        const period = 4200 + (idx % 7) * 530;
        const phase = ((now + idx * 1370) % period) / period;
        if (phase < 0.24) {
          const t = phase / 0.24;
          const baseAlpha = (l.alpha == null ? 1 : l.alpha) * Math.sin(t * Math.PI);
          for (let tail = 0; tail < 3; tail++) {
            const tt = Math.max(0, t - tail * 0.045);
            const tx = Math.round(x0 + (x1 - x0) * tt);
            const ty = Math.round(y0 + (y1 - y0) * tt);
            ctx.globalAlpha = baseAlpha * (tail === 0 ? 0.95 : tail === 1 ? 0.6 : 0.3);
            ctx.fillStyle = tail === 0 ? '#ffffff' : l.color;
            ctx.fillRect(tx, ty, 1, 1);
          }
        }
      }
    });

    if (fx) {
      // 1) 선 스윕: 강화 점등(upgrade), 하위 해금 예고(unlock), 선행 경로 스캔(pathScan), 초기화 역순 소등(respec)
      if (fx.sweeps && fx.sweeps.length) {
        fx.sweeps = fx.sweeps.filter(s => now < s.start + s.dur + 30);
        fx.sweeps.forEach(s => {
          const raw = (now - s.start) / Math.max(1, s.dur);
          if (raw < 0) return;
          const t = Math.min(1, raw);
          const x0 = px(s.x1, s.y1), y0 = py(s.x1, s.y1), x1 = px(s.x2, s.y2), y1 = py(s.x2, s.y2);

          if (s.kind === 'upgrade') {
            const p = easeOutCubic(t);
            const hx = Math.round(x0 + (x1 - x0) * p);
            const hy = Math.round(y0 + (y1 - y0) * p);
            ctx.globalAlpha = s.alpha == null ? 1 : s.alpha;
            ctx.fillStyle = s.color;
            plotLine(ctx, x0, y0, hx, hy, true, s.dash);
            // 밝은 선두 광선
            const tailP = Math.max(0, p - 0.28);
            const tx = Math.round(x0 + (x1 - x0) * tailP);
            const ty = Math.round(y0 + (y1 - y0) * tailP);
            ctx.globalAlpha = 0.95;
            ctx.fillStyle = '#ffffff';
            plotLine(ctx, tx, ty, hx, hy, false);
            plotSparkCross(ctx, hx, hy, 2, '#ffffff', 0.95);
          } else if (s.kind === 'unlock') {
            const p = easeOutCubic(t);
            const hx = Math.round(x0 + (x1 - x0) * p);
            const hy = Math.round(y0 + (y1 - y0) * p);
            ctx.globalAlpha = (s.alpha == null ? 0.9 : s.alpha) * (0.45 + 0.55 * p);
            ctx.fillStyle = s.color;
            plotLine(ctx, x0, y0, hx, hy, false, [2, 2]);
            if (p < 0.98) plotSparkCross(ctx, hx, hy, 1, '#fff7d6', 0.85);
          } else if (s.kind === 'pathScan') {
            const head = Math.min(1, t * 1.25);
            const tail = Math.max(0, head - 0.42);
            const fade = Math.sin(t * Math.PI);
            const ax = Math.round(x0 + (x1 - x0) * tail);
            const ay = Math.round(y0 + (y1 - y0) * tail);
            const bx = Math.round(x0 + (x1 - x0) * head);
            const by = Math.round(y0 + (y1 - y0) * head);
            ctx.globalAlpha = 0.75 * fade;
            ctx.fillStyle = s.color || '#ffffff';
            plotLine(ctx, ax, ay, bx, by, true);
            ctx.globalAlpha = 0.95 * fade;
            ctx.fillStyle = '#ffffff';
            ctx.fillRect(bx, by, 1, 1);
          } else if (s.kind === 'respec') {
            // 끝점(x2,y2)에서 시작점(x1,y1)으로 거꾸로 타들어가며 소등
            const remain = Math.max(0, 1 - easeOutCubic(t));
            if (remain > 0.02) {
              const hx = Math.round(x0 + (x1 - x0) * remain);
              const hy = Math.round(y0 + (y1 - y0) * remain);
              ctx.globalAlpha = (s.alpha == null ? 1 : s.alpha) * (0.35 + 0.65 * remain);
              ctx.fillStyle = s.color;
              plotLine(ctx, x0, y0, hx, hy, true, s.dash);
              plotSparkCross(ctx, hx, hy, 1, '#fde68a', 0.85 * remain);
            }
          }
        });
      }

      // 2) 노드 원형 파동 & 십자 성광 / 별가루 버스트
      if (fx.bursts && fx.bursts.length) {
        fx.bursts = fx.bursts.filter(b => now < b.start + b.dur + 30);
        fx.bursts.forEach(b => {
          const raw = (now - b.start) / Math.max(1, b.dur);
          if (raw < 0) return;
          const t = Math.min(1, raw);
          const p = easeOutCubic(t);
          const cx = px(b.x, b.y), cy = py(b.x, b.y);
          const fade = Math.max(0, 1 - t);

          if (b.kind === 'upgrade' || b.kind === 'heart') {
            const baseR = b.kind === 'heart' ? 28 : 18;
            const maxR = b.kind === 'heart' ? 68 : 44;
            const r = baseR + (maxR - baseR) * p;
            ctx.globalAlpha = fade * 0.9;
            ctx.fillStyle = t < 0.3 ? '#ffffff' : b.color;
            plotRing(ctx, cx, cy, sx(r), sy(r), t > 0.55 ? [1, 1] : null, 1);
            // 4방향 픽셀 불꽃
            const dist = sx(14 + 26 * p);
            const distY = sy(14 + 26 * p);
            ctx.globalAlpha = fade;
            ctx.fillStyle = '#ffffff';
            ctx.fillRect(Math.round(cx + dist), cy, 1, 1);
            ctx.fillRect(Math.round(cx - dist), cy, 1, 1);
            ctx.fillRect(cx, Math.round(cy + distY), 1, 1);
            ctx.fillRect(cx, Math.round(cy - distY), 1, 1);
          } else if (b.kind === 'max') {
            // 이중 픽셀 링 + 8방향 십자 성광 + 흩어지는 별가루 8개
            const r1 = 18 + 42 * p;
            const r2 = 12 + 26 * p;
            ctx.globalAlpha = fade * 0.95;
            ctx.fillStyle = t < 0.25 ? '#ffffff' : b.color;
            plotRing(ctx, cx, cy, sx(r1), sy(r1), t > 0.6 ? [1, 1] : null, 1);
            ctx.globalAlpha = fade * 0.7;
            ctx.fillStyle = '#ffffff';
            plotRing(ctx, cx, cy, sx(r2), sy(r2), [2, 2], 1);
            const ray = Math.round((1 - t) * 5) + 1;
            if (t < 0.7) plotSparkCross(ctx, cx, cy, ray, '#ffffff', (1 - t / 0.7) * 0.95);
            for (let i = 0; i < 8; i++) {
              const ang = (i / 8) * Math.PI * 2 + (i % 2 ? 0.18 : -0.12);
              const spd = i % 2 ? 46 : 34;
              const dx = Math.cos(ang) * sx(14 + spd * p);
              const dy = Math.sin(ang) * sy(14 + spd * p);
              ctx.globalAlpha = fade * (i % 2 ? 0.95 : 0.75);
              ctx.fillStyle = i % 2 === 0 ? '#ffffff' : b.color;
              ctx.fillRect(Math.round(cx + dx), Math.round(cy + dy), 1, 1);
            }
          } else if (b.kind === 'unlock') {
            const r = 14 + 22 * p;
            ctx.globalAlpha = fade * 0.75;
            ctx.fillStyle = b.color;
            plotRing(ctx, cx, cy, sx(r), sy(r), [1, 2], 1);
          } else if (b.kind === 'respec') {
            // 소멸하며 사방으로 흩어지는 작은 픽셀 먼지
            const r = 24 * (1 - p * 0.7);
            ctx.globalAlpha = fade * 0.75;
            ctx.fillStyle = b.color;
            plotRing(ctx, cx, cy, sx(r), sy(r), [1, 1], 1);
            for (let i = 0; i < 6; i++) {
              const ang = (i / 6) * Math.PI * 2 + 0.3;
              const dx = Math.cos(ang) * sx(6 + 22 * p);
              const dy = Math.sin(ang) * sy(6 + 22 * p) - sy(6 * p);
              ctx.globalAlpha = fade * 0.85;
              ctx.fillStyle = i % 2 ? '#fde68a' : b.color;
              ctx.fillRect(Math.round(cx + dx), Math.round(cy + dy), 1, 1);
            }
          }
        });
      }

      // 3) 비행 픽셀 오브 (심장 별 에너지 흡수 / 재화 소모·환급 픽셀 비행)
      if (fx.orbs && fx.orbs.length) {
        fx.orbs = fx.orbs.filter(o => now < o.start + o.dur + 30);
        fx.orbs.forEach(o => {
          const raw = (now - o.start) / Math.max(1, o.dur);
          if (raw < 0) return;
          const t = Math.min(1, raw);
          const x0 = px(o.x1, o.y1), y0 = py(o.x1, o.y1), x1 = px(o.x2, o.y2), y1 = py(o.x2, o.y2);
          const mx = (x0 + x1) * 0.5;
          const my = (y0 + y1) * 0.5;
          const dx = x1 - x0, dy = y1 - y0;
          const len = Math.hypot(dx, dy) || 1;
          const arc = o.arc == null ? 14 : o.arc;
          const cx = mx - (dy / len) * arc;
          const cy = my + (dx / len) * arc;
          const posAt = u => {
            const k = 1 - u;
            return [
              Math.round(k * k * x0 + 2 * k * u * cx + u * u * x1),
              Math.round(k * k * y0 + 2 * k * u * cy + u * u * y1),
            ];
          };
          const tailCount = o.small ? 3 : 5;
          for (let i = tailCount - 1; i >= 0; i--) {
            const u = Math.max(0, t - i * 0.045);
            const [ox, oy] = posAt(u);
            const alpha = (1 - i / tailCount) * (t > 0.88 ? (1 - t) / 0.12 : 1);
            ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
            ctx.fillStyle = i === 0 ? '#ffffff' : o.color;
            ctx.fillRect(ox, oy, 1, 1);
            if (!o.small && i === 0) {
              ctx.globalAlpha = Math.max(0, Math.min(1, alpha * 0.65));
              ctx.fillStyle = o.color;
              ctx.fillRect(ox - 1, oy, 1, 1);
              ctx.fillRect(ox + 1, oy, 1, 1);
              ctx.fillRect(ox, oy - 1, 1, 1);
              ctx.fillRect(ox, oy + 1, 1, 1);
            }
          }
        });
      }
    }

    ctx.globalAlpha = 1;
  };

  const ensureLoop = () => {
    if (frameRef.current) return;
    const still = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (still) {
      draw();
      return;
    }
    let last = 0;
    const tick = now => {
      const revealDone = revealRef.current == null || now - revealRef.current > revealEndRef.current;
      if (revealDone && revealRef.current != null) revealRef.current = null;
      const keepRunning = !revealDone || dataRef.current.idlePulse || hasActiveFx(now);
      if (!keepRunning) {
        frameRef.current = 0;
        draw(now);
        return;
      }
      frameRef.current = requestAnimationFrame(tick);
      if (revealDone && now - last < 1000 / 30) return;
      last = now;
      draw(now);
    };
    frameRef.current = requestAnimationFrame(tick);
  };

  useEffect(() => {
    const canvas = canvasRef.current;
    const host = canvas && canvas.parentElement;
    if (!host) return undefined;
    const resize = () => {
      const w = Math.max(1, Math.ceil(host.clientWidth / PIXEL));
      const h = Math.max(1, Math.ceil(host.clientHeight / PIXEL));
      const scale = dataRef.current.smooth ? PIXEL * Math.min(3, window.devicePixelRatio || 1) : 1;
      if (sizeRef.current === w + 'x' + h + 'x' + scale) return;
      sizeRef.current = w + 'x' + h + 'x' + scale;
      cellsRef.current = { w, h };
      canvas.width = Math.round(w * scale);
      canvas.height = Math.round(h * scale);
      draw();
    };
    const items = (dataRef.current.lines || []).concat(dataRef.current.rings || []);
    const end = items.reduce((m, it) => {
      const reveal = it.delay == null ? 0 : it.delay + (it.dur || 0);
      const grow = it.growDelay == null ? 0 : it.growDelay + (it.growDur || 0);
      return Math.max(m, reveal, grow);
    }, 0);
    const still = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (end > 0 && !still) {
      revealRef.current = performance.now();
      revealEndRef.current = end;
    }
    resize();
    const observer = new ResizeObserver(resize);
    observer.observe(host);
    if ((end > 0 || dataRef.current.idlePulse || hasActiveFx(performance.now())) && !still) {
      ensureLoop();
    }
    return () => {
      observer.disconnect();
      if (frameRef.current) {
        cancelAnimationFrame(frameRef.current);
        frameRef.current = 0;
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    draw();
    if (dataRef.current.idlePulse || hasActiveFx(performance.now())) {
      ensureLoop();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, fxVersion]);

  return <canvas ref={canvasRef} className={`pixel-links${smooth ? ' is-smooth' : ''}`} aria-hidden="true" />;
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

// 성흔 노드 원. 픽셀 칸 대신 매끄러운 원으로 그린다. 바깥부터 후광(선택 표시)·테두리 두 겹·안쪽 채움이고 겹 두께는 2px.
function arcPoint(c, r, a) {
  return `${(c + r * Math.sin(a)).toFixed(2)} ${(c - r * Math.cos(a)).toFixed(2)}`;
}

// 12시부터 시계 방향 각도 a0~a1의 고리 조각(안 반지름 rIn, 바깥 rOut).
function ringSector(c, rIn, rOut, a0, a1) {
  const large = a1 - a0 > Math.PI ? 1 : 0;
  return `M${arcPoint(c, rOut, a0)}A${rOut} ${rOut} 0 ${large} 1 ${arcPoint(c, rOut, a1)}L${arcPoint(c, rIn, a1)}A${rIn} ${rIn} 0 ${large} 0 ${arcPoint(c, rIn, a0)}Z`;
}

const SEG_PARTS = 8;

// 테두리 두 겹을 12시부터 시계 방향으로 segments개의 호로 자른다. 호 사이는 틈을 두고,
// 호마다 작은 조각으로 나눠 조각별 진행률(t)을 남겨 강화 시 호가 순서대로 차오르게 한다.
function discSegments(size, segments) {
  const c = size / 2, span = (Math.PI * 2) / segments;
  const out = [];
  for (let seg = 0; seg < segments; seg++) {
    [[c - 4, c - 2, true], [c - 5, c - 4, false]].forEach(([rIn, rOut, outer]) => {
      const gap = 1.2 / rIn;
      const a0 = seg * span + gap, a1 = (seg + 1) * span - gap;
      for (let k = 0; k < SEG_PARTS; k++) {
        const s0 = a0 + ((a1 - a0) * k) / SEG_PARTS;
        const s1 = a0 + ((a1 - a0) * (k + 1)) / SEG_PARTS + (k < SEG_PARTS - 1 ? 0.02 : 0);
        out.push({ d: ringSector(c, rIn, rOut, s0, s1), seg, outer, t: k / SEG_PARTS });
      }
    });
  }
  return out;
}

export function PixelDisc({ size, segments = 0, filled = 0, fillDuration = 0 }) {
  const c = size / 2;
  const halo = <circle cx={c} cy={c} r={c} className="pixel-disc-halo" />;
  if (segments > 1) {
    return (
      <svg className="pixel-disc is-segmented" width={size} height={size} viewBox={`0 0 ${size} ${size}`} aria-hidden="true"
        style={fillDuration > 0 ? { '--seg-duration': `${fillDuration}ms` } : undefined}
      >
        {halo}
        <circle cx={c} cy={c} r={c - 2} className="pixel-disc-fill" />
        {discSegments(size, segments).map((p, i) => {
          const filling = fillDuration > 0 && p.seg === filled - 1;
          return (
            <path
              key={i}
              d={p.d}
              className={`pixel-disc-seg${p.outer ? '' : ' is-inner'}${p.seg < filled ? ' is-on' : ''}${filling ? ' is-filling' : ''}`}
              style={filling ? { '--seg-t': p.t } : undefined}
            />
          );
        })}
      </svg>
    );
  }
  return (
    <svg className="pixel-disc" width={size} height={size} viewBox={`0 0 ${size} ${size}`} aria-hidden="true">
      {halo}
      <circle cx={c} cy={c} r={c - 2} className="pixel-disc-ring" />
      <circle cx={c} cy={c} r={c - 4} className="pixel-disc-ring2" />
      <circle cx={c} cy={c} r={c - 6} className="pixel-disc-fill" />
    </svg>
  );
}
