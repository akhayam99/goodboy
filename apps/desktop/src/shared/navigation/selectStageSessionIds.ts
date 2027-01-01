import type { SessionId } from '@goodboy/types';
import { stagePlaceIdOf } from '../../store/slices/shellStage/stagePlaceIdOf';
import type { StageAddress } from './stageAddress';
import { selectStageViewIds } from './selectStageViewIds';

type Params = {
  readonly state: Omit<StageAddress, 'drawerGrid' | 'appStudio'>;
};

const NONE: ReadonlyArray<SessionId> = [];

export const selectStageSessionIds = ({ state }: Params): ReadonlyArray<SessionId> => {
  const ids = selectStageViewIds({ state }).filter(
    (id): id is SessionId => stagePlaceIdOf({ id }) === null,
  );
  return ids.length === 0 ? NONE : ids;
};
