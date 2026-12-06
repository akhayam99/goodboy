import { FILM_GRAPH } from './FILM_GRAPH';
import { FILM_HULL_INSET } from './FILM_HULL_INSET';
import { FILM_NODE_SIZE } from './FILM_NODE_SIZE';
import type { FilmHullStage } from './FilmHullStage';
import type { FilmLayout } from './FilmLayout';
import type { FilmPoint } from './FilmPoint';
import { hullOf } from './hullOf';

type Params = {
  readonly layout: FilmLayout;
  readonly lane: string;
};

export const hullStages = ({ layout, lane }: Params): readonly FilmHullStage[] => {
  const [w, h] = FILM_NODE_SIZE[layout];
  const [inset] = FILM_HULL_INSET[layout];
  const nodes = FILM_GRAPH.filter((node) => node.lane === lane);
  const beats = [...new Set(nodes.map((node) => node.beat))];
  return beats.map((beat, index) => {
    const upTo = new Set(beats.slice(0, index + 1));
    const corners = nodes
      .filter((node) => upTo.has(node.beat))
      .flatMap((node): FilmPoint[] => {
        const [x, y] = node.place[layout];
        return [
          [x + inset, y + inset],
          [x + w - inset, y + inset],
          [x + w - inset, y + h - inset],
          [x + inset, y + h - inset],
        ];
      });
    const fresh = nodes.filter((node) => node.beat === beat);
    const cx = fresh.reduce((sum, node) => sum + node.place[layout][0] + w / 2, 0) / fresh.length;
    const cy = fresh.reduce((sum, node) => sum + node.place[layout][1] + h / 2, 0) / fresh.length;
    const d = `M${hullOf({ points: corners })
      .map(([px, py]) => `${px} ${py}`)
      .join('L')}Z`;
    return { lane, beat, d, origin: [cx, cy] };
  });
};
