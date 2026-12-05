import { FILM_TOTAL_UNITS } from './FILM_TOTAL_UNITS';
import { FILM_UNITS } from './FILM_UNITS';
import type { FilmSpan } from './FilmSpan';

export const FILM_BEATS: Readonly<Record<string, FilmSpan>> = Object.fromEntries(
  Object.entries(FILM_UNITS).map(([name, [start, end]]): [string, FilmSpan] => [
    name,
    [start / FILM_TOTAL_UNITS, end / FILM_TOTAL_UNITS],
  ]),
);
