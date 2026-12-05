(function () {
  const lifetime = 440;
  const layers = [
    {offset: 0, spread: 1.4, color: '#387dff', alpha: .12},
    {offset: 0, spread: .95, color: '#5aa8ff', alpha: .23},
    {offset: -.64, spread: .105, color: '#8fdcff', alpha: .75},
    {offset: .58, spread: .08, color: '#a8dcff', alpha: .72},
    {offset: 0, spread: .16, color: '#e0f7ff', alpha: .92},
  ];

  function curve(ctx, edge) {
    for (let i = 1; i < edge.length - 1; i++) {
      const p = edge[i], next = edge[i + 1];
      ctx.quadraticCurveTo(p.x, p.y, (p.x + next.x) / 2, (p.y + next.y) / 2);
    }
    const end = edge[edge.length - 1];
    ctx.lineTo(end.x, end.y);
  }

  const slowLayers = [
    {offset: 0, spread: 1.2, color: '#b8862f', alpha: .1},
    {offset: 0, spread: .8, color: '#f0c44f', alpha: .2},
    {offset: 0, spread: .18, color: '#fff0b8', alpha: .6},
  ];

  function draw(ctx, points, time, x, y, width, palette, blend = 'lighter') {
    if (points.length < 2) return;
    const start = points[0], end = points[points.length - 1];
    const fade = 1 - (time - end.t) / lifetime;
    if (fade <= 0 || end.t <= start.t) return;

    const span = end.t - start.t;
    const path = points.map((p, i) => {
      const prev = points[i - 1] || p, next = points[i + 1] || p;
      let dx = next.x - prev.x, dy = next.y - prev.y;
      if (Math.hypot(dx, dy) < 1) { dx = next.x - p.x; dy = next.y - p.y; }
      const length = Math.hypot(dx, dy) || 1;
      const taper = Math.pow((p.t - start.t) / span, .85) * Math.min(1, span / 130);
      const nx = -dy / length, ny = dx / length;
      const halfWidth = typeof width === 'function' ? width(p, nx, ny) : width;
      return {x: p.x, y: p.y, nx: nx * taper * halfWidth, ny: ny * taper * halfWidth};
    });
    const edgeAt = (offset) => path.map(p => ({x: p.x + p.nx * offset, y: p.y + p.ny * offset}));

    ctx.save();
    ctx.translate(x, y);
    ctx.globalCompositeOperation = blend;
    const alpha = ctx.globalAlpha * fade;
    (palette || layers).forEach(layer => {
      const left = edgeAt(layer.offset + layer.spread), right = edgeAt(layer.offset - layer.spread).reverse();
      ctx.beginPath();
      ctx.moveTo(left[0].x, left[0].y);
      curve(ctx, left);
      ctx.lineTo(right[0].x, right[0].y);
      curve(ctx, right);
      ctx.closePath();
      ctx.fillStyle = layer.color;
      ctx.globalAlpha = alpha * layer.alpha;
      ctx.fill();
    });
    ctx.restore();
  }

  // Same ribbon as the ghost trail, in gold (황금 개체).
  const goldLayers = [
    {offset: 0, spread: 1.4, color: '#c07a10', alpha: .12},
    {offset: 0, spread: .95, color: '#f0b030', alpha: .23},
    {offset: -.64, spread: .105, color: '#ffd860', alpha: .75},
    {offset: .58, spread: .08, color: '#ffe590', alpha: .72},
    {offset: 0, spread: .16, color: '#fff6d0', alpha: .92},
  ];
  const smokeLayers = [
    {offset: 0, spread: 1.4, color: '#141219', alpha: .16},
    {offset: 0, spread: .95, color: '#0b0a0f', alpha: .4},
    {offset: -.64, spread: .105, color: '#484451', alpha: .47},
    {offset: .58, spread: .08, color: '#37343f', alpha: .42},
    {offset: 0, spread: .16, color: '#09080d', alpha: .6},
  ];

  const api = {draw, lifetime, slowLayers, goldLayers, smokeLayers};
  if (typeof module !== 'undefined') module.exports = api;
  else window.ghostTrailFx = api;
}());
