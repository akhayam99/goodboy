import type { FilmLayout } from './FilmLayout';
import type { FilmRect } from './FilmRect';

export const FILM_ANCHORS: Readonly<Record<string, Readonly<Record<FilmLayout, FilmRect>>>> = {
  lead: { wide: [20, 286, 180, 88], tall: [50, 0, 250, 76] },
  store: { wide: [686, 250, 56, 70], tall: [31, 442, 56, 54] },
  n1: { wide: [630, 232, 168, 52], tall: [8, 432, 102, 58] },
};
