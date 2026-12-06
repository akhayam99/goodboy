import type { FilmLayout } from './FilmLayout';

export type FilmEdgeParams = {
  readonly from: string;
  readonly to: string;
  readonly layout: FilmLayout;
  readonly slot?: number;
  readonly slots?: number;
};
