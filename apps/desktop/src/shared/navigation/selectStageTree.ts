import type { PaneNode } from '@goodboy/ui';
import type { AppState } from '../../store/types';

type Params = {
  readonly state: Pick<AppState, 'shellStage' | 'currentWorkspaceId'>;
};

export const selectStageTree = ({ state }: Params): PaneNode | null =>
  state.currentWorkspaceId === null ? null : (state.shellStage[state.currentWorkspaceId] ?? null);
