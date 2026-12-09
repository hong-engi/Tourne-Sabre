// 로비 스킨 캐러셀 무대 위에 깔리는 앰비언트 픽셀 파티클 캔버스(먼지·꽃잎·별·프리즘·불씨, 잠금 시 차가운 먼지).
import { useEffect, useRef } from 'react';

const PX = 2; // 캔버스 1px = CSS 2px
const LOCKED_COLOR = '#94a3b8';
const EMBER_CORE = '#ffd27a';

function rand(a, b) { return a + Math.random() * (b - a); }

// 파티클을 종류별 초기값으로 (재)생성한다. initial이면 화면 전체에 흩뿌린다.
function spawn(p, w, h, kind, locked, initial, idx) {
  p.idx = idx;
  p.x = rand(0, w);
  p.phase = rand(0, Math.PI * 2);
  p.sway = rand(0.5, 1.5);
  p.tw = rand(0.8, 2.2);
  p.size = Math.random() < 0.7 ? 1 : 2;
  p.life = 0;
  const slow = locked ? 0.5 : 1;
  const k = locked ? 'dust' : kind;
  if (k === 'petal') {
    p.y = initial ? rand(0, h) : -3;
    p.vy = rand(5, 11) * slow;
    p.vx = rand(-2, 2);
    p.swayAmp = rand(6, 14);
    p.tint = Math.random() < 0.25;
  } else if (k === 'ember') {
    p.y = initial ? rand(0, h) : h + 2;
    p.vy = -rand(12, 26) * slow;
    p.vx = rand(-2, 2);
    p.swayAmp = rand(2, 5);
    p.core = idx % 3 === 0;
  } else if (k === 'star') {
    p.y = rand(0, h);
    p.vy = rand(-1.5, 1.5);
    p.vx = rand(-2, 2);
    p.swayAmp = 0;
    p.cross = idx % 5 === 0;
  } else {
    // dust / prism
    p.y = initial ? rand(0, h) : h + 2;
    p.vy = -rand(2.5, 7) * slow;
    p.vx = 0;
    p.swayAmp = rand(2, 6);
  }
}

function SkinParticles({ accent, kind, locked }) {
  const canvasRef = useRef(null);
  const propsRef = useRef({ accent, kind, locked });
  propsRef.current = { accent, kind, locked };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return undefined;
    const ctx = canvas.getContext('2d');
    if (!ctx) return undefined;

    let w = 0;
    let h = 0;
    let particles = [];
    let lastKey = '';
    let raf = 0;
    let last = 0;
    let t = 0;
    const mq = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : null;
    let reduced = !!(mq && mq.matches);

    const effective = () => {
      const p = propsRef.current;
      return { kind: p.locked ? 'dust' : (p.kind || 'dust'), locked: !!p.locked, accent: p.accent || '#ffffff' };
    };

    const rebuild = () => {
      const e = effective();
      const base = Math.round(Math.min(60, Math.max(40, (w * h) / 2500)));
      const count = e.locked ? Math.round(base * 0.6) : base;
      particles = [];
      for (let i = 0; i < count; i += 1) {
        const p = {};
        spawn(p, w, h, e.kind, e.locked, true, i);
        particles.push(p);
      }
      lastKey = `${e.kind}|${e.locked}`;
    };

    const resize = () => {
      const r = canvas.getBoundingClientRect();
      const nw = Math.max(1, Math.round(r.width / PX));
      const nh = Math.max(1, Math.round(r.height / PX));
      if (nw === w && nh === h) return;
      w = nw;
      h = nh;
      canvas.width = w;
      canvas.height = h;
      rebuild();
    };

    const draw = () => {
      const e = effective();
      if (`${e.kind}|${e.locked}` !== lastKey) rebuild();
      ctx.clearRect(0, 0, w, h);
      const alphaMul = e.locked ? 0.7 : 1;
      for (let i = 0; i < particles.length; i += 1) {
        const p = particles[i];
        const sx = Math.sin(t * p.sway + p.phase) * p.swayAmp;
        const x = p.x + sx;
        const tw = 0.5 + 0.5 * Math.sin(t * p.tw + p.phase);
        let a = 0.3 + 0.45 * tw;
        let color = e.locked ? LOCKED_COLOR : e.accent;
        let shape = 'dot';
        if (e.kind === 'petal' && !e.locked) {
          shape = 'petal';
          a = 0.45 + 0.3 * tw;
          if (p.tint) color = '#ffffff';
        } else if (e.kind === 'star' && !e.locked) {
          if (p.cross) { shape = 'cross'; a = 0.35 + 0.4 * tw; }
        } else if (e.kind === 'prism' && !e.locked) {
          if (tw > 0.7) color = '#e9d4ff';
        } else if (e.kind === 'ember' && !e.locked) {
          const fade = Math.max(0, Math.min(1, p.y / h));
          a = (0.3 + 0.45 * (0.6 + 0.4 * Math.sin(t * 14 + p.phase * 5))) * (0.25 + 0.75 * fade);
          if (p.core) color = EMBER_CORE;
        }
        ctx.globalAlpha = Math.max(0, Math.min(0.75, a * alphaMul));
        ctx.fillStyle = color;
        const ix = Math.round(x);
        const iy = Math.round(p.y);
        if (shape === 'petal') {
          ctx.fillRect(ix, iy, 2, p.size);
        } else if (shape === 'cross') {
          ctx.fillRect(ix, iy, 1, 1);
          if (tw > 0.4) {
            ctx.fillRect(ix - 1, iy, 1, 1);
            ctx.fillRect(ix + 1, iy, 1, 1);
            ctx.fillRect(ix, iy - 1, 1, 1);
            ctx.fillRect(ix, iy + 1, 1, 1);
          }
        } else {
          const s = e.kind === 'star' && !e.locked ? 1 : p.size;
          ctx.fillRect(ix, iy, s, s);
        }
      }
      ctx.globalAlpha = 1;
    };

    const step = (dt) => {
      const e = effective();
      for (let i = 0; i < particles.length; i += 1) {
        const p = particles[i];
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        if (p.y < -4 || p.y > h + 4 || p.x < -16 || p.x > w + 16) {
          if (e.kind === 'star' && !e.locked) {
            p.x = (p.x + w + 32) % (w + 32) - 16;
            p.y = (p.y + h + 8) % (h + 8) - 4;
          } else {
            spawn(p, w, h, e.kind, e.locked, false, p.idx);
          }
        }
      }
    };

    const frame = (now) => {
      raf = 0;
      if (reduced) return;
      if (document.hidden) { last = 0; return; }
      const dt = last ? Math.min(0.05, (now - last) / 1000) : 0;
      last = now;
      t += dt;
      step(dt);
      draw();
      raf = requestAnimationFrame(frame);
    };

    const start = () => {
      if (raf || reduced || document.hidden) return;
      last = 0;
      raf = requestAnimationFrame(frame);
    };
    const stop = () => {
      if (raf) cancelAnimationFrame(raf);
      raf = 0;
    };

    const onVisibility = () => { if (document.hidden) stop(); else start(); };
    const onMotion = () => {
      reduced = !!(mq && mq.matches);
      if (reduced) { stop(); ctx.clearRect(0, 0, canvas.width, canvas.height); } else start();
    };

    resize();
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(resize) : null;
    if (ro) ro.observe(canvas);
    document.addEventListener('visibilitychange', onVisibility);
    if (mq) {
      if (mq.addEventListener) mq.addEventListener('change', onMotion);
      else if (mq.addListener) mq.addListener(onMotion);
    }
    if (!reduced) start();

    return () => {
      stop();
      if (ro) ro.disconnect();
      document.removeEventListener('visibilitychange', onVisibility);
      if (mq) {
        if (mq.removeEventListener) mq.removeEventListener('change', onMotion);
        else if (mq.removeListener) mq.removeListener(onMotion);
      }
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      className="skin-particles"
      aria-hidden="true"
      style={{ width: '100%', height: '100%', imageRendering: 'pixelated' }}
    />
  );
}

export default SkinParticles;
