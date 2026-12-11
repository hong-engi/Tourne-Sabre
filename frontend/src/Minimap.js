import {useEffect, useRef} from 'react';
import {map} from './map';
import {arenaZoom} from './mapdraw';
const {worldLimit} = require('./gameRules');
const {getArenaVertices, stageArena} = require('./arenaGeometry');

// Top-right minimap. Drawn on a tiny native-resolution canvas (one canvas
// pixel = one art pixel) and scaled up 2x with pixelated rendering, so it
// matches the pixel HUD. Redraws ~10 times a second from the live map state.
const COLORS = {
  floor: '#13242c', grid: '#1c3540', wall: '#56736a',
  view: '#d5e5d255', ring: '#e8735a',
  orb: '#9be38a', capture: '#7eeeff',
  enemy: '#e8735a', elite: '#ffd87a', boss: '#ff4a3d', bossCore: '#fff2d8',
  ally: '#7eb8ff', me: '#ffffff', meCore: '#82d9ba',
};
const HIDDEN_PARTS = new Set(['segment', 'balloonPart', 'drum', 'debris', 'egg', 'bannerFlag']);

export function minimapPoint(x, y, limit, size) {
  const s = (size - 2) / (2 * limit);
  return {
    x: Math.max(1, Math.min(size - 2, Math.round(1 + (x + limit) * s - .5))),
    y: Math.max(1, Math.min(size - 2, Math.round(1 + (y + limit) * s - .5))),
  };
}

export function drawMinimap(ctx, size, {me, enemies = [], players = [], orbs = [], bossRing = null, stageTheme = null, fieldEvent = null, view = null, time = 0}) {
  const limit = worldLimit(me && me.mode);
  const scale = (size - 2) / (2 * limit);
  const dot = (x, y, color, r = 0) => {
    const p = minimapPoint(x, y, limit, size);
    ctx.fillStyle = color;
    ctx.fillRect(p.x - r, p.y - r, 2 * r + 1, 2 * r + 1);
    return p;
  };
  ctx.clearRect(0, 0, size, size);
  ctx.fillStyle = COLORS.floor; ctx.fillRect(0, 0, size, size);
  // Quarter grid, dotted every other pixel.
  ctx.fillStyle = COLORS.grid;
  for (let q = 1; q < 4; q++) {
    const at = Math.round(q * size / 4);
    for (let i = 1; i < size - 1; i += 2) {ctx.fillRect(at, i, 1, 1); ctx.fillRect(i, at, 1, 1);}
  }
  ctx.fillStyle = COLORS.wall;
  ctx.fillRect(0, 0, size, 1); ctx.fillRect(0, size - 1, size, 1); ctx.fillRect(0, 0, 1, size); ctx.fillRect(size - 1, 0, 1, size);
  if (view && me) {
    const a = minimapPoint(me.pos.x - view.w, me.pos.y - view.h, limit, size);
    const b = minimapPoint(me.pos.x + view.w, me.pos.y + view.h, limit, size);
    ctx.strokeStyle = COLORS.view; ctx.lineWidth = 1;
    ctx.strokeRect(a.x + .5, a.y + .5, Math.max(1, b.x - a.x), Math.max(1, b.y - a.y));
  }
  if (bossRing && bossRing.r > 0) {
    const steps=Math.max(96,Math.ceil(bossRing.r*scale*7));
    for(const vertex of getArenaVertices(bossRing,steps))dot(vertex.x,vertex.y,COLORS.ring);
  }
  const stage = bossRing ? null : stageArena(stageTheme);
  if (stage) for (const o of stage.obstacles) dot(o.x, o.y, COLORS.ring, 1);
  for (const o of orbs) {
    if (o.vac || o.pulled) continue;
    if (o.kind === 'capture') dot(o.x, o.y, COLORS.capture, 1);
    else dot(o.x, o.y, COLORS.orb);
  }
  let boss = null;
  for (const e of enemies) {
    if (!(e.hp > 0) || HIDDEN_PARTS.has(e.type)) continue;
    if (e.tier === 'boss') {boss = boss || e; continue;}
    if (e.tier === 'elite') continue;
    if (e.part && e.type !== 'decoy') continue;
    const p = minimapPoint(e.x, e.y, limit, size);
    ctx.fillStyle = COLORS.enemy; ctx.fillRect(p.x, p.y, 2, 2);
  }
  for (const e of enemies) if (e.hp > 0 && e.tier === 'elite') dot(e.x, e.y, COLORS.elite, 1);
  if (fieldEvent) {
    const p=minimapPoint(fieldEvent.x,fieldEvent.y,limit,size);
    const color={convoy:'#ffd34d',rush:'#be6eff',blood:'#ff6b6b',ward:'#92e4d3'}[fieldEvent.kind]||'#ffe395';
    if (fieldEvent.kind==='rush'&&fieldEvent.outer) {
      ctx.strokeStyle=color;ctx.lineWidth=1;
      ctx.beginPath();ctx.arc(p.x,p.y,Math.max(3,fieldEvent.outer*(size-2)/(2*limit)),0,Math.PI*2);ctx.stroke();
    } else {
      ctx.fillStyle='#172127';ctx.fillRect(p.x-3,p.y-3,7,7);
      ctx.fillStyle=color;ctx.fillRect(p.x-2,p.y-2,5,5);
    }
  }
  const myId = me && me.id;
  for (const p of players) if (p && p._id !== myId && p.hp > 0) dot(p.x, p.y, COLORS.ally, 1);
  if (boss) {
    const blink = Math.floor(time / 300) % 2 === 0;
    dot(boss.x, boss.y, blink ? COLORS.boss : COLORS.bossCore, 2);
    dot(boss.x, boss.y, blink ? COLORS.bossCore : COLORS.boss, 0);
  }
  if (me && me.pos) {
    // Player: a white plus with a mint centre.
    const p = minimapPoint(me.pos.x, me.pos.y, limit, size);
    ctx.fillStyle = COLORS.me;
    ctx.fillRect(p.x - 2, p.y, 5, 1); ctx.fillRect(p.x, p.y - 2, 1, 5);
    ctx.fillStyle = COLORS.meCore; ctx.fillRect(p.x, p.y, 1, 1);
  }
}

export default function Minimap({touch = false}) {
  const ref = useRef(null);
  const size = touch ? 52 : 72;
  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas && canvas.getContext && canvas.getContext('2d');
    if (!ctx) return undefined;
    let frame = 0, last = 0;
    const tick = now => {
      frame = requestAnimationFrame(tick);
      if (now - last < 100) return;
      last = now;
      const me = map.activePlayer;
      const board = document.getElementById('gameboard');
      const boardW = (board && board.clientWidth) || window.innerWidth;
      const boardH = (board && board.clientHeight) || window.innerHeight;
      const zoom = arenaZoom({width: boardW, height: boardH});
      drawMinimap(ctx, size, {
        me, enemies: map.enemyList, players: (map.playerList || []).filter(p => !((p.stealthUntil || 0) > map.serverNow())), orbs: map.orbs, bossRing: map.bossRing, stageTheme: map.stageTheme, fieldEvent: map.fieldEvent,
        view: {w: boardW / 2 / zoom, h: boardH / 2 / zoom}, time: now,
      });
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [size]);
  return <div className="minimap" role="img" aria-label="미니맵: 경기장 전체와 내 위치, 적, 보스">
    <canvas ref={ref} width={size} height={size} className="minimap-canvas"/>
  </div>;
}
