import type { FilmEffort } from './FilmEffort';

export const FILM_EFFORT_STEP = {
  low: 1,
  medium: 2,
  high: 3,
} as const satisfies Record<FilmEffort, number>;
