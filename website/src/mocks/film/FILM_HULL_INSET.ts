import type { FilmLayout } from './FilmLayout';

export const FILM_HULL_INSET: Readonly<Record<FilmLayout, readonly [number, number]>> = {
  wide: [20, 34],
  tall: [16, 22],
};
