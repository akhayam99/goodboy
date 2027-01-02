import type { StudioKind } from '../navigation/studio';
import type { StagePlaceId } from './stagePlaceIds';

type Params = {
  readonly kind: StudioKind | null;
};

const PLACES: Partial<Record<StudioKind, StagePlaceId>> = {
  inbox: '@inbox',
  chat: '@chat',
  mail: '@mail',
  team: '@team',
  calendar: '@calendar',
};

export const stagePlaceOfStudio = ({ kind }: Params): StagePlaceId | null =>
  kind === null ? null : (PLACES[kind] ?? null);
