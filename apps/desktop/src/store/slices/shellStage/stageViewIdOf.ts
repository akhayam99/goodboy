import { brandId, type SessionId } from '@goodboy/types';
import { stagePlaceIdOf } from './stagePlaceIdOf';
import type { StageViewId } from './stagePlaceIds';

type Params = {
  readonly id: string;
};

export const stageViewIdOf = ({ id }: Params): StageViewId =>
  stagePlaceIdOf({ id }) ?? brandId<SessionId>({ value: id });
