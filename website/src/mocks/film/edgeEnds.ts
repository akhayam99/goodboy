import { FILM_GRAPH } from './FILM_GRAPH';
import type { FilmEdgeParams } from './FilmEdgeParams';
import type { FilmEdgeRoute } from './FilmEdgeRoute';
import { rectOf } from './rectOf';

const SPREAD = 12;
const TALL_SPREAD = 10;
const TALL_MID = 175;

type Ends = {
  readonly x1: number;
  readonly y1: number;
  readonly x2: number;
  readonly y2: number;
  readonly route: FilmEdgeRoute;
};

export const edgeEnds = ({ from, to, layout, slot = 0, slots = 1 }: FilmEdgeParams): Ends => {
  const [ax, ay, aw, ah] = rectOf({ id: from, layout });
  const [bx, by, bw, bh] = rectOf({ id: to, layout });
  if (layout === 'wide') {
    const offset = (slot - (slots - 1) / 2) * SPREAD;
    return { x1: ax + aw, y1: ay + ah / 2, x2: bx, y2: by + bh / 2 + offset, route: 'curve' };
  }
  const targetMid = bx + bw / 2;
  if (from === 'lead') {
    const isLeft = targetMid < TALL_MID;
    return {
      x1: isLeft ? bx + bw + 12 : bx - 12,
      y1: ay + ah,
      x2: isLeft ? bx + bw : bx,
      y2: by + bh / 2,
      route: 'side',
    };
  }
  const sourceMid = ax + aw / 2;
  const isSameColumn = Math.abs(sourceMid - targetMid) < 1;
  const isBlocked =
    isSameColumn &&
    FILM_GRAPH.some((node) => {
      const [nx, ny, nw] = rectOf({ id: node.id, layout });
      return nx < sourceMid && nx + nw > sourceMid && ny > ay + ah && ny < by;
    });
  if (isBlocked) {
    return { x1: ax, y1: ay + ah / 2, x2: bx, y2: by + bh / 2, route: 'gutter' };
  }
  const offset = isSameColumn ? 0 : (slot - (slots - 1) / 2) * TALL_SPREAD;
  return { x1: sourceMid, y1: ay + ah, x2: targetMid + offset, y2: by, route: 'elbow' };
};
