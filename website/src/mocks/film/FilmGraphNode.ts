import type { AgentKind } from '../kit/spec';
import type { FilmEffort } from './FilmEffort';
import type { FilmModelName } from './FilmModelName';
import type { FilmPlace } from './FilmPlace';

export type FilmGraphNode = {
  readonly id: string;
  readonly kind: AgentKind;
  readonly model: FilmModelName;
  readonly effort: FilmEffort;
  readonly lane: string;
  readonly place: FilmPlace;
  readonly beat: string;
  readonly start: string;
  readonly done: string;
};
