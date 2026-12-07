import React from 'react';

const CELLS = [0, 1, 2, 3, 4, 5, 6, 7, 8];

export default function PixelCloseIcon({ size = 18 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 10 10" aria-hidden="true" shapeRendering="crispEdges">
      {CELLS.map(i => <rect key={`s${i}`} x={i + 1} y={i + 1} width="1" height="1" className="px-x-shade" />)}
      {CELLS.map(i => <rect key={`t${i}`} x={9 - i} y={i + 1} width="1" height="1" className="px-x-shade" />)}
      {CELLS.map(i => <rect key={`a${i}`} x={i} y={i} width="2" height="1" className="px-x-ink" />)}
      {CELLS.map(i => <rect key={`b${i}`} x={8 - i} y={i} width="2" height="1" className="px-x-ink" />)}
    </svg>
  );
}
