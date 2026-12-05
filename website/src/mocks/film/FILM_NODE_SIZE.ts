import type { FilmLayout } from './FilmLayout';

export const FILM_NODE_SIZE: Readonly<Record<FilmLayout, readonly [number, number]>> = {
  wide: [168, 52],
  tall: [102, 58],
};
