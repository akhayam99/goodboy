import type { FilmTask } from './FilmTask';

export type FilmTaskGroup = {
  readonly name: string;
  readonly count: number;
  readonly tasks: readonly FilmTask[];
};
