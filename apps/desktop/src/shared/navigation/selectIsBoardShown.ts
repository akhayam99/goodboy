import type { AppState } from '../../store/types';

type Params = {
  readonly state: Pick<
    AppState,
    'openBoardWorkspaceId' | 'currentWorkspaceId' | 'currentSessionId'
  >;
};

export const selectIsBoardShown = ({ state }: Params): boolean =>
  state.currentWorkspaceId !== null &&
  state.currentSessionId === null &&
  state.openBoardWorkspaceId === state.currentWorkspaceId;
