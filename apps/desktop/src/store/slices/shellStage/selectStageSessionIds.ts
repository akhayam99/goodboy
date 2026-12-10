import { paneLeavesOf } from '@goodboy/ui';
import { brandId, type SessionId } from '@goodboy/types';
import type { AppState } from '../../types';
import { selectStageTree } from '../../../shared/navigation/selectStageTree';

type Params = {
  readonly state: Pick<AppState, 'shellStage' | 'currentWorkspaceId' | 'currentSessionId'>;
};

const NONE: ReadonlyArray<SessionId> = [];

export const selectStageSessionIds = ({ state }: Params): ReadonlyArray<SessionId> => {
  const tree = selectStageTree({ state });
  if (tree === null || state.currentSessionId === null) {
    return NONE;
  }
  const ids = paneLeavesOf({ tree }).map((leaf) => brandId<SessionId>({ value: leaf.id }));
  return ids.includes(state.currentSessionId) ? ids : NONE;
};
