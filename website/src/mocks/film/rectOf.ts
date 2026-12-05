import { FILM_ANCHORS } from './FILM_ANCHORS';
import { FILM_GRAPH } from './FILM_GRAPH';
import { FILM_NODE_SIZE } from './FILM_NODE_SIZE';
import type { FilmLayout } from './FilmLayout';
import type { FilmRect } from './FilmRect';

type Params = {
  readonly id: string;
  readonly layout: FilmLayout;
};

export const rectOf = ({ id, layout }: Params): FilmRect => {
  const anchor = FILM_ANCHORS[id];
  if (anchor !== undefined) {
    return anchor[layout];
  }
  const node = FILM_GRAPH.find((item) => item.id === id);
  const [width, height] = FILM_NODE_SIZE[layout];
  const [x, y] = node === undefined ? [0, 0] : node.place[layout];
  return [x, y, width, height];
};
