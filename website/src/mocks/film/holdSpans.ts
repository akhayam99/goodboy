import { FILM_HOLDS } from './FILM_HOLDS';
import type { FilmSpan } from './FilmSpan';

type Params = {
  readonly prefix: string;
};

export const holdSpans = ({ prefix }: Params): Readonly<Record<string, FilmSpan>> =>
  Object.fromEntries(
    FILM_HOLDS.slice(1).map((hold, index): [string, FilmSpan] => [
      `${prefix}${index + 1}`,
      [FILM_HOLDS[index] + 0.5, hold - 0.5],
    ]),
  );
