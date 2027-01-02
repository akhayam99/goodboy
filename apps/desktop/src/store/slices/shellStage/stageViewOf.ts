import { brandId, type SessionId } from '@goodboy/types';
import { stagePlaceIdOf } from './stagePlaceIdOf';
import type { StagePlaceId } from './stagePlaceIds';

type Params = {
  readonly id: string;
};

export type StageView =
  | { readonly kind: 'place'; readonly placeId: StagePlaceId }
  | { readonly kind: 'session'; readonly sessionId: SessionId };

export const stageViewOf = ({ id }: Params): StageView => {
  const placeId = stagePlaceIdOf({ id });
  return placeId === null
    ? { kind: 'session', sessionId: brandId<SessionId>({ value: id }) }
    : { kind: 'place', placeId };
};
