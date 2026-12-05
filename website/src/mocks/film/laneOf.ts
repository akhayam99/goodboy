import { FILM_GRAPH } from './FILM_GRAPH';

type Params = {
  readonly from: string;
  readonly to: string;
};

export const laneOf = ({ from, to }: Params) => {
  const target = FILM_GRAPH.find((node) => node.id === to)?.lane ?? '';
  if (target !== '') {
    return target;
  }
  return FILM_GRAPH.find((node) => node.id === from)?.lane ?? '';
};
