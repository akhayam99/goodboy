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
  >;
};

export const selectIsHomeShown = ({ state }: Params): boolean =>
  selectIsMainEmpty({ state }) && !selectHasOpenTool({ state });
