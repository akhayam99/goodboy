import type { FilmSpan } from './FilmSpan';

type Params = {
  readonly prefix: string;
  readonly count: number;
  readonly start: number;
  readonly step: number;
  readonly length: number;
};

export const stagger = ({ prefix, count, start, step, length }: Params) =>
  Object.fromEntries(
    Array.from({ length: count }, (_, index): [string, FilmSpan] => [
      `${prefix}${index}`,
      [start + index * step, start + index * step + length],
    ]),
  );
