import type { AppState } from '../../store/types';
import { selectHasOpenTool } from './selectHasOpenTool';
import { selectIsMainEmpty } from './selectIsMainEmpty';

type Params = {
  readonly state: Pick<
    AppState,
    | 'openBoardWorkspaceId'
    | 'openSessionDraftWorkspaceId'
    | 'currentWorkspaceId'
    | 'currentSessionId'
    | 'drawerGrid'
    | 'appStudio'
  >;
};

export const selectIsPageYielded = ({ state }: Params): boolean =>
  state.appStudio === null && selectIsMainEmpty({ state }) && selectHasOpenTool({ state });
