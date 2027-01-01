import type { AppState } from '../../store/types';
import { selectIsSessionDraftShown } from '../../store/slices/sessionDraft/selectIsSessionDraftShown';
import { stagePlaceOfStudio } from '../../store/slices/shellStage/stagePlaceOfStudio';
import { columnPlaceOf, type ColumnPlace } from './columnPlace';
import type { StageAddress } from './stageAddress';
import { selectFocusedPlace } from './selectFocusedPlace';
import { selectIsBoardShown } from './selectIsBoardShown';
import { selectStageStudio } from './selectStageStudio';

type Params = {
  readonly state: StageAddress &
    Pick<AppState, 'openSessionDraftWorkspaceId' | 'shellStageFocus' | 'shellStageStudios'>;
};

export const selectColumnPlace = ({ state }: Params): ColumnPlace => {
  const isCovered =
    state.appStudio !== null && stagePlaceOfStudio({ kind: state.appStudio.kind }) === null;
  const focused = isCovered ? null : selectFocusedPlace({ state });
  const studio =
    focused === null ? state.appStudio : selectStageStudio({ state, placeId: focused });
  return columnPlaceOf({
    hasSession: state.currentSessionId !== null,
    isDraftShown: selectIsSessionDraftShown({ state }),
    isBoardShown: focused === '@board' || selectIsBoardShown({ state }),
    studio: studio?.kind ?? null,
  });
};
