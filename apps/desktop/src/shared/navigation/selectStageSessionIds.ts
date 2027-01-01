import { paneLeavesOf } from '@goodboy/ui';
import { brandId, type SessionId } from '@goodboy/types';
import type { AppState } from '../../store/types';
import { stageTreeWithSolo } from '../../store/slices/shellStage/stageTreeWithSolo';
import { selectStageTree } from './selectStageTree';

type Params = {
  readonly state: Pick<AppState, 'shellStage' | 'currentWorkspaceId' | 'currentSessionId'>;
};

const NONE: ReadonlyArray<SessionId> = [];

export const selectStageSessionIds = ({ state }: Params): ReadonlyArray<SessionId> => {
  const tree = selectStageTree({ state });
  if (tree === null || state.currentSessionId === null) {
    return NONE;
  }
  const shown = stageTreeWithSolo({ tree, soloId: state.currentSessionId });
  const ids = paneLeavesOf({ tree: shown }).map((leaf) => brandId<SessionId>({ value: leaf.id }));
  return ids.includes(state.currentSessionId) ? ids : NONE;
};
