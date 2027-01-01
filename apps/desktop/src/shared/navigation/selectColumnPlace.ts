import type { AppState } from '../../store/types';
import { selectIsSessionDraftShown } from '../../store/slices/sessionDraft/selectIsSessionDraftShown';
import { selectFocusedPlace } from './selectFocusedPlace';
import { selectIsBoardShown } from './selectIsBoardShown';
import { columnPlaceOf, type ColumnPlace } from './columnPlace';

type Params = {
  readonly state: Pick<
    AppState,
    | 'appStudio'
    | 'currentSessionId'
    | 'currentWorkspaceId'
    | 'openSessionDraftWorkspaceId'
    | 'openBoardWorkspaceId'
    | 'shellStage'
    | 'shellStageFocus'
    | 'drawerGrid'
  >;
};

export const selectColumnPlace = ({ state }: Params): ColumnPlace =>
  columnPlaceOf({
    hasSession: state.currentSessionId !== null,
    isDraftShown: selectIsSessionDraftShown({ state }),
    isBoardShown:
      selectIsBoardShown({ state }) ||
      (state.appStudio === null && selectFocusedPlace({ state }) === '@board'),
    studio: state.appStudio?.kind ?? null,
  });
