import type { SessionId } from '@goodboy/types';
import { selectIsGridShown } from './selectIsGridShown';
import { selectStageSessionIds } from './selectStageSessionIds';
import type { StageAddress } from './stageAddress';

type Params = {
  readonly state: StageAddress;
  readonly sessionId: SessionId;
};

export const selectIsInSplit = ({ state, sessionId }: Params): boolean =>
  selectIsGridShown({ state }) && selectStageSessionIds({ state }).includes(sessionId);
