import type { PaneNode } from '@goodboy/ui';
import { stagedKeysShownOf } from './stagedKeysShownOf';
import type { AppState } from '../../store/types';
import { selectStageTree } from './selectStageTree';
import { stageTreeViewOf } from './stageTreeViewOf';

type Params = {
  readonly state: Pick<
    AppState,
    'shellStage' | 'currentWorkspaceId' | 'currentSessionId' | 'drawerGrid' | 'appStudio'
  >;
};

export const selectStageViewTree = ({ state }: Params): PaneNode | null =>
  stageTreeViewOf({
    tree: selectStageTree({ state }),
    soloId: state.currentSessionId,
    staged: stagedKeysShownOf({ state }),
  });
