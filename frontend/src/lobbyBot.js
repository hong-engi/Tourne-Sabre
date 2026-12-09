// 로비 배경 영웅의 조종. 전투·피해·경험치는 실제 엔진(솔로 Worker와 frameUpdate)이 처리하고,
// 여기서는 키보드 대신 쓸 이동 방향만 정한다. 좌표는 로비 카메라 중심(월드 0,0) 기준이다.
const ENGAGE_RANGE = 900;
const PICKUP_RANGE = 380;
const CROWD_RANGE = 140;
const KEEP_FROM_PANEL = 46;

function inside(point, block, pad) {
  return !!block && point.x > block.x0 - pad && point.x < block.x1 + pad && point.y > block.y0 - pad && point.y < block.y1 + pad;
}

function nearest(from, list, range, skip) {
  let best = null, bestD = range;
  for (let i = 0; i < list.length; i++) {
    const p = list[i];
    if (skip && skip(p)) continue;
    const d = Math.hypot(p.x - from.x, p.y - from.y);
    if (d < bestD) { best = p; bestD = d; }
  }
  return best;
}

// 로비 화면에서 영웅이 처음 설 자리: 카드 옆 넓은 쪽 빈 곳.
export function lobbyStartPoint(bounds, block) {
  if (!block) return {x: -bounds.hx * .5, y: 0};
  const left = block.x0 + bounds.hx, right = bounds.hx - block.x1;
  const x = right > left ? (block.x1 + bounds.hx) / 2 : (block.x0 - bounds.hx) / 2;
  return {x, y: Math.max(-bounds.hy * .5, Math.min(bounds.hy * .5, (block.y0 + block.y1) / 2))};
}

// state는 호출하는 쪽이 들고 있는 작은 기억(선회 방향·바꿀 시각)이다.
export function lobbyBotMove(hero, enemies, pickups, bounds, block, state, now) {
  const at = hero.pos;
  const live = enemies.filter(e => e.hp > 0);
  const prey = nearest(at, live, ENGAGE_RANGE);
  const preyD = prey ? Math.hypot(prey.x - at.x, prey.y - at.y) : Infinity;
  const unreachable = p => Math.abs(p.x) > bounds.hx || Math.abs(p.y) > bounds.hy || inside(p, block, hero.r);
  // 경험치 조각은 가까운 적이 없을 때 주우러 간다. 몸이 닿으면 엔진이 먹는다.
  const loot = preyD > 170 ? nearest(at, pickups, prey ? PICKUP_RANGE : Infinity, unreachable) : null;
  let dx = 0, dy = 0;
  if (loot) {
    const lx = loot.x - at.x, ly = loot.y - at.y, d = Math.hypot(lx, ly) || 1;
    dx = lx / d; dy = ly / d;
  } else if (prey) {
    const px = prey.x - at.x, py = prey.y - at.y, d = preyD || 1;
    const ux = px / d, uy = py / d;
    if (now > state.orbitUntil) { state.orbitUntil = now + 2500 + Math.random() * 2500; state.orbitDir = Math.random() < .5 ? -1 : 1; }
    const tx = -uy * state.orbitDir, ty = ux * state.orbitDir;
    // 검이 닿는 거리를 유지하며 옆으로 돌고, 둘러싸이면 몰린 반대쪽으로 빠진다.
    const reach = hero.r + (prey.r || 20) + (hero.sw_r || 70);
    const closeIn = d > reach + 70 ? 1 : d > reach ? .35 : -.7;
    const side = d > reach + 70 ? .25 : .9;
    dx = ux * closeIn + tx * side; dy = uy * closeIn + ty * side;
    for (let i = 0; i < live.length; i++) {
      const o = live[i], ox = at.x - o.x, oy = at.y - o.y, od = Math.hypot(ox, oy) || 1, near = CROWD_RANGE + (o.r || 20);
      if (od < near) { dx += ox / od * (near - od) / near * 1.4; dy += oy / od * (near - od) / near * 1.4; }
    }
  } else {
    // 싸울 상대가 없으면 시작 자리 쪽으로 천천히 돌아간다.
    const home = lobbyStartPoint(bounds, block), hx = home.x - at.x, hy = home.y - at.y, d = Math.hypot(hx, hy);
    if (d > 60) { dx = hx / d * .5; dy = hy / d * .5; }
  }
  // 화면 밖으로 나가지 않게 가장자리에서 안쪽으로 민다.
  const edgeX = Math.abs(at.x) - (bounds.hx - 40), edgeY = Math.abs(at.y) - (bounds.hy - 40);
  if (edgeX > 0) dx -= Math.sign(at.x) * Math.min(2, edgeX / 40);
  if (edgeY > 0) dy -= Math.sign(at.y) * Math.min(2, edgeY / 40);
  // 로비 카드 뒤로 숨지 않게 카드 근처에서는 가장 가까운 바깥쪽으로 비켜 간다.
  const pad = hero.r + KEEP_FROM_PANEL;
  if (inside(at, block, pad)) {
    const out = [
      {d: at.x - (block.x0 - pad), x: -1, y: 0}, {d: block.x1 + pad - at.x, x: 1, y: 0},
      {d: at.y - (block.y0 - pad), x: 0, y: -1}, {d: block.y1 + pad - at.y, x: 0, y: 1},
    ].sort((a, b) => a.d - b.d)[0];
    const push = Math.min(2, out.d / 30 + .6);
    dx += out.x * push; dy += out.y * push;
  }
  const len = Math.hypot(dx, dy);
  return len > 1 ? {x: dx / len, y: dy / len} : {x: dx, y: dy};
}

// 데스크톱 로비에서는 용사가 화면 가장자리 여백과 로비 카드 주변 여백을 넘지 못한다.
// 넉백·돌진·순간이동으로 밀려도 벽처럼 막고, 그 방향 속도는 버린다.
export const LOBBY_EDGE_PAD = 24;
export const LOBBY_PANEL_PAD = 20;
export function holdLobbyHero(hero, bounds, block) {
  const at = hero.pos, v = hero.speed, r = hero.r || 0;
  const mx = Math.max(0, bounds.hx - LOBBY_EDGE_PAD - r), my = Math.max(0, bounds.hy - LOBBY_EDGE_PAD - r);
  if (at.x > mx || at.x < -mx) { at.x = Math.max(-mx, Math.min(mx, at.x)); if (v && v.x * at.x > 0) v.x = 0; }
  if (at.y > my || at.y < -my) { at.y = Math.max(-my, Math.min(my, at.y)); if (v && v.y * at.y > 0) v.y = 0; }
  const pad = r + LOBBY_PANEL_PAD;
  if (!inside(at, block, pad)) return;
  const out = [
    {d: at.x - (block.x0 - pad), axis: 'x', to: block.x0 - pad, sign: -1},
    {d: block.x1 + pad - at.x, axis: 'x', to: block.x1 + pad, sign: 1},
    {d: at.y - (block.y0 - pad), axis: 'y', to: block.y0 - pad, sign: -1},
    {d: block.y1 + pad - at.y, axis: 'y', to: block.y1 + pad, sign: 1},
  ].sort((a, b) => a.d - b.d)[0];
  at[out.axis] = out.to;
  if (v && v[out.axis] * out.sign < 0) v[out.axis] = 0;
}
