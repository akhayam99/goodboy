import { FILM_EDGES } from './FILM_EDGES';
import { FILM_VIEW } from './FILM_VIEW';
import type { FilmLayout } from './FilmLayout';
import type { FilmVars } from './FilmVars';
import { edgeEnds } from './edgeEnds';
import { edgePath } from './edgePath';
import { laneOf } from './laneOf';

type Props = {
  readonly layout: FilmLayout;
};

export const FilmLinks = ({ layout }: Props) => (
  <svg
    className="fmLayer fmLinks"
    data-layout={layout}
    viewBox={FILM_VIEW[layout]}
    aria-hidden="true"
  >
    {FILM_EDGES.map(([from, to, beat]) => {
      const siblings = FILM_EDGES.filter((edge) => edge[1] === to);
      const slot = siblings.findIndex((edge) => edge[0] === from);
      const params = { from, to, layout, slot, slots: siblings.length };
      const { x1, y1, x2, y2 } = edgeEnds(params);
      const style: FilmVars = { '--draw': `var(--${beat})` };
      return (
        <g key={`${from}-${to}`} className="fmEdge" data-lane={laneOf({ from, to })} style={style}>
          <path d={edgePath(params)} pathLength={1} />
          <circle className="fmEdgeFrom" cx={x1} cy={y1} r={3.5} />
          <circle className="fmEdgeTo" cx={x2} cy={y2} r={3.5} />
        </g>
      );
    })}
  </svg>
);
