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

  let trailBuffer;
  const PIXEL = 3, MAX_CELLS = 1024;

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
    const paintLayers = (target, baseAlpha) => {
      (palette || layers).forEach(layer => {
        const left = edgeAt(layer.offset + layer.spread), right = edgeAt(layer.offset - layer.spread).reverse();
        target.beginPath();
        target.moveTo(left[0].x, left[0].y);
        curve(target, left);
        target.lineTo(right[0].x, right[0].y);
        curve(target, right);
        target.closePath();
        target.fillStyle = layer.color;
        target.globalAlpha = baseAlpha * layer.alpha;
        target.fill();
      });
    };

    const m = ctx.getTransform && ctx.getTransform(), doc = ctx.canvas && ctx.canvas.ownerDocument;
    if (m && doc) {
      if (!trailBuffer) trailBuffer = doc.createElement('canvas').getContext('2d');
      let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity, maxHalf = 0;
      for (let i = 0; i < path.length; i++) {
        const p = path[i];
        if (p.x < minX) minX = p.x;
        if (p.y < minY) minY = p.y;
        if (p.x > maxX) maxX = p.x;
        if (p.y > maxY) maxY = p.y;
        const hw = Math.hypot(p.nx, p.ny);
        if (hw > maxHalf) maxHalf = hw;
      }
      const pad = Math.max(maxHalf * 1.6, 8) + 6;
      minX -= pad; minY -= pad; maxX += pad; maxY += pad;
      const bx0 = Math.floor(minX / PIXEL) * PIXEL, by0 = Math.floor(minY / PIXEL) * PIXEL;
      let cell = PIXEL;
      let bw = Math.max(1, Math.ceil((maxX - bx0) / cell)), bh = Math.max(1, Math.ceil((maxY - by0) / cell));
      if (Math.max(bw, bh) > MAX_CELLS) {
        cell = Math.max(maxX - bx0, maxY - by0) / MAX_CELLS;
        bw = Math.max(1, Math.ceil((maxX - bx0) / cell));
        bh = Math.max(1, Math.ceil((maxY - by0) / cell));
      }
      const buffer = trailBuffer.canvas;
      if (buffer.width < bw || buffer.height < bh) {
        buffer.width = Math.max(buffer.width, bw);
        buffer.height = Math.max(buffer.height, bh);
      }
      trailBuffer.setTransform(1, 0, 0, 1, 0, 0);
      trailBuffer.globalAlpha = 1;
      trailBuffer.globalCompositeOperation = 'source-over';
      trailBuffer.clearRect(0, 0, bw, bh);
      trailBuffer.setTransform(1 / cell, 0, 0, 1 / cell, -bx0 / cell, -by0 / cell);
      trailBuffer.globalCompositeOperation = blend;
      paintLayers(trailBuffer, 1);

      ctx.save();
      ctx.translate(x, y);
      ctx.globalCompositeOperation = blend;
      ctx.globalAlpha = ctx.globalAlpha * fade;
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(buffer, 0, 0, bw, bh, bx0, by0, bw * cell, bh * cell);
      ctx.restore();
      return;
    }

    ctx.save();
    ctx.translate(x, y);
    ctx.globalCompositeOperation = blend;
    paintLayers(ctx, ctx.globalAlpha * fade);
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
  // Red ribbon for stalker (추격자) at max acceleration.
  const stalkerLayers = [
    {offset: 0, spread: 1.4, color: '#9e1c26', alpha: .14},
    {offset: 0, spread: .95, color: '#e0353f', alpha: .25},
    {offset: -.64, spread: .105, color: '#ff6b6b', alpha: .75},
    {offset: .58, spread: .08, color: '#ff8a80', alpha: .72},
    {offset: 0, spread: .16, color: '#ffe3e3', alpha: .92},
  ];

  const api = {draw, lifetime, slowLayers, goldLayers, smokeLayers, stalkerLayers};
  if (typeof module !== 'undefined') module.exports = api;
  else window.ghostTrailFx = api;
}());
