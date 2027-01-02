import { BOARD_PLACE, HOME_PLACE, useAppStore } from '../../store';
import { openAssistantDock } from './openAssistantDock';
import { selectIsBoardShown } from './selectIsBoardShown';
import { selectIsMainEmpty } from './selectIsMainEmpty';
import { studioKey } from '../../store/slices/navigation/studio';
import { destinationStudioOf } from '../../store/slices/navigation/destinationStudioOf';
import { selectIsSessionDraftShown } from '../../store/slices/sessionDraft/selectIsSessionDraftShown';
import { isStudioOverSession } from './columnPlace';
import type { PageDestinationId } from './destinations';
import { stagePlaceIdOf } from '../../store/slices/shellStage/stagePlaceIdOf';
import { stagePlaceOfStudio } from '../../store/slices/shellStage/stagePlaceOfStudio';
import { selectColumnPlace } from './selectColumnPlace';
import { focusStagePlace } from './focusStagePlace';
import { selectStageViewIds } from './selectStageViewIds';

type Params = {
  readonly id: PageDestinationId | 'home' | 'board';
};

export const openDestination = ({ id }: Params): void => {
  const state = useAppStore.getState();
  const placeId = stagePlaceIdOf({ id: `@${id}` });
  const isCovered =
    state.appStudio !== null && stagePlaceOfStudio({ kind: state.appStudio.kind }) === null;
  if (placeId !== null && !isCovered && selectStageViewIds({ state }).includes(placeId)) {
    focusStagePlace({ placeId });
    return;
  }
  if (id === 'home') {
    if (!selectIsMainEmpty({ state }) || state.appStudio !== null) {
      state.navigate({ to: HOME_PLACE, ...(state.appStudio !== null && { mode: 'replace' }) });
    }
    return;
  }
  if (id === 'board') {
    if (
      state.currentSessionId !== null ||
      state.appStudio !== null ||
      selectIsSessionDraftShown({ state }) ||
      !selectIsBoardShown({ state })
    ) {
      state.navigate({ to: BOARD_PLACE, ...(state.appStudio !== null && { mode: 'replace' }) });
    }
    return;
  }
  if (id === 'voice') {
    openAssistantDock({ isWide: true });
    return;
  }
  if (id === 'notes') {
    state.openNotes({});
    return;
  }
  const place = selectColumnPlace({ state });
  if (isStudioOverSession({ place }) && place === id) {
    return;
  }
  const studio = destinationStudioOf({ id, state });
  if (id === 'workflows' && state.appStudio !== null) {
    if (studioKey({ studio: state.appStudio }) === studioKey({ studio })) {
      return;
    }
  }
  state.navigate({ studio, mode: 'replace' });
};
