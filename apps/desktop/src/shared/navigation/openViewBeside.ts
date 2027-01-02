import { paneDropRegistry, type PaneSide } from '@goodboy/ui';
import { useAppStore } from '../../store';
import { destinationStudioOf } from '../../store/slices/navigation/destinationStudioOf';
import type { StageViewId } from '../../store/slices/shellStage/stagePlaceIds';
import type { StageOutcome } from '../../store/slices/shellStage/types';
import { focusStageView } from './focusStageView';
import { noteStageOutcome } from './noteStageOutcome';
import { selectFocusedPlace } from './selectFocusedPlace';
import { stageViewKeyOf } from './stageViewKeyOf';
import { stageViewTitleOf } from './stageViewTitleOf';

type Params = {
  readonly viewId: StageViewId;
  readonly side?: PaneSide;
  readonly anchorId?: StageViewId;
};

export const openViewBeside = async ({
  viewId,
  side = 'right',
  anchorId,
}: Params): Promise<StageOutcome> => {
  const state = useAppStore.getState();
  const workspaceId = state.currentWorkspaceId;
  const title = stageViewTitleOf({ sessions: state.sessions, id: viewId });
  const anchor = anchorId ?? selectFocusedPlace({ state }) ?? stageViewKeyOf({ state });
  if (workspaceId === null || title === null) {
    return { isDone: false, sentence: null };
  }
  if (anchor === null || anchor === viewId) {
    focusStageView({ id: viewId });
    return { isDone: true, sentence: null };
  }
  if (viewId === '@chat' && state.shellStageStudios['@chat'] === undefined) {
    state.setStageStudio({ placeId: '@chat', studio: destinationStudioOf({ id: 'chat', state }) });
  }
  const room = paneDropRegistry.current()?.stage() ?? null;
  const outcome = await state.openBesideOnStage({
    workspaceId,
    anchorId: anchor,
    viewId,
    side,
    title,
    ...(room === null || room.width <= 0 || room.height <= 0
      ? {}
      : { room: { width: room.width, height: room.height } }),
  });
  if (outcome.isDone) {
    focusStageView({ id: viewId });
    return outcome;
  }
  return noteStageOutcome({ workspaceId, outcome });
};
