import type { FilmPoint } from './FilmPoint';

type Params = {
  readonly points: readonly FilmPoint[];
};

type CrossParams = {
  readonly o: FilmPoint;
  readonly a: FilmPoint;
  readonly b: FilmPoint;
};

const cross = ({ o, a, b }: CrossParams) =>
  (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);

const half = ({ points }: Params) => {
  const chain: FilmPoint[] = [];
  points.forEach((point) => {
    while (
      chain.length >= 2 &&
      cross({ o: chain[chain.length - 2], a: chain[chain.length - 1], b: point }) <= 0
    ) {
      chain.pop();
    }
    chain.push(point);
  });
  chain.pop();
  return chain;
};

export const hullOf = ({ points }: Params): readonly FilmPoint[] => {
  const sorted = [...points].sort((a, b) => (a[0] === b[0] ? a[1] - b[1] : a[0] - b[0]));
  if (sorted.length < 3) {
    return sorted;
  }
  return [...half({ points: sorted }), ...half({ points: [...sorted].reverse() })];
};
