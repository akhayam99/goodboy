import type { FilmEdgeParams } from './FilmEdgeParams';
import { edgeEnds } from './edgeEnds';

const RADIUS = 6;
const GUTTER = 9;
const APPROACH = 10;

export const edgePath = ({ from, to, layout, slot = 0, slots = 1 }: FilmEdgeParams) => {
  const { x1, y1, x2, y2, route } = edgeEnds({ from, to, layout, slot, slots });
  if (route === 'curve') {
    const bend = (x2 - x1) / 2;
    return `M${x1} ${y1}C${x1 + bend} ${y1} ${x2 - bend} ${y2} ${x2} ${y2}`;
  }
  if (route === 'side') {
    const sign = x2 < x1 ? -1 : 1;
    return `M${x1} ${y1}V${y2 - RADIUS}Q${x1} ${y2} ${x1 + sign * RADIUS} ${y2}H${x2}`;
  }
  if (route === 'gutter') {
    const gx = x1 - GUTTER;
    return `M${x1} ${y1}H${gx + RADIUS}Q${gx} ${y1} ${gx} ${y1 + RADIUS}V${y2 - RADIUS}Q${gx} ${y2} ${gx + RADIUS} ${y2}H${x2}`;
  }
  if (Math.abs(x2 - x1) < 1) {
    return `M${x1} ${y1}V${y2}`;
  }
  const ym = y2 - APPROACH;
  const sign = x2 < x1 ? -1 : 1;
  const r = Math.min(RADIUS, Math.abs(x2 - x1) / 2);
  return `M${x1} ${y1}V${ym - r}Q${x1} ${ym} ${x1 + sign * r} ${ym}H${x2 - sign * r}Q${x2} ${ym} ${x2} ${ym + r}V${y2}`;
};
