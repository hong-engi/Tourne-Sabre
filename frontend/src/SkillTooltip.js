import React from 'react';
import DescriptionText from './DescriptionText';

// 8x8 pixel clock drawn on a grid so it stays crisp next to the pixel skill icons.
const CLOCK_PIXELS=[
  '..####..',
  '.#....#.',
  '#...#..#',
  '#...#..#',
  '#...##.#',
  '#......#',
  '.#....#.',
  '..####..',
];

export function PixelClock(){
  const rects=[];
  CLOCK_PIXELS.forEach((row,y)=>[...row].forEach((c,x)=>{
    if(c==='#')rects.push(<rect key={`${x}-${y}`} x={x} y={y} width="1" height="1"/>);
  }));
  return <svg className="skill-tooltip-clock" viewBox="0 0 8 8" width="16" height="16" shapeRendering="crispEdges" aria-hidden="true" focusable="false">
    <rect x="2" y="1" width="4" height="6" className="skill-tooltip-clock-face"/>
    <rect x="1" y="2" width="6" height="4" className="skill-tooltip-clock-face"/>
    {rects}
  </svg>;
}

export default function SkillTooltip({id,className='',description,cooldown}){
  const seconds=(Math.max(0,cooldown||0)/1000).toFixed(1);
  return <span id={id} role="tooltip" className={`skill-tooltip ${className}`.trim()}>
    {description&&<span className="skill-tooltip-desc"><DescriptionText text={description}/></span>}
    {cooldown>0&&<span className="skill-tooltip-cooldown">
      <PixelClock/>
      <span className="skill-tooltip-cooldown-label">재사용 대기시간</span>{' '}
      <span className="skill-tooltip-cooldown-value">{seconds}초</span>
    </span>}
  </span>;
}
