import type { AppState } from '../../store/types';
import { selectIsSessionDraftShown } from '../../store/slices/sessionDraft/selectIsSessionDraftShown';
import { selectIsBoardShown } from './selectIsBoardShown';

type Params = {
  readonly state: Pick<
    AppState,
    | 'openBoardWorkspaceId'
    | 'openSessionDraftWorkspaceId'
    | 'currentWorkspaceId'
    | 'currentSessionId'
  >;
};

export const selectIsMainEmpty = ({ state }: Params): boolean =>
  state.currentWorkspaceId !== null &&
  state.currentSessionId === null &&
  !selectIsSessionDraftShown({ state }) &&
  !selectIsBoardShown({ state });
