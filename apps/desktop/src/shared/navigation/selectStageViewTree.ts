import type { PaneNode } from '@goodboy/ui';
import { EMPTY_DRAWER_GRID } from '../../store/slices/drawer/state';
import type { AppState } from '../../store/types';
import { selectStageTree } from './selectStageTree';
import { stageTreeViewOf } from './stageTreeViewOf';

type Params = {
  readonly state: Pick<AppState, 'shellStage' | 'currentWorkspaceId' | 'drawerGrid'>;
};

const NONE: ReadonlyArray<string> = [];

export const selectStageViewTree = ({ state }: Params): PaneNode | null =>
  stageTreeViewOf({
    tree: selectStageTree({ state }),
    staged: (state.drawerGrid ?? EMPTY_DRAWER_GRID).stage?.keys ?? NONE,
  });
