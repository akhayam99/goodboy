import { paneLeavesOf, paneNeighbourOf, type PaneNode, type PaneSide } from '@goodboy/ui';
import { useAppStore } from '../../store';
import type { StageViewId } from '../../store/slices/shellStage/stagePlaceIds';
import { stageViewOf } from '../../store/slices/shellStage/stageViewOf';
import { stagePlaceIdOf } from '../../store/slices/shellStage/stagePlaceIdOf';
import { noteStageOutcome } from './noteStageOutcome';
import { focusStageSession } from './focusStageSession';
import { openStagePlace } from './openStagePlace';
import { selectFocusedPlace } from './selectFocusedPlace';
import { selectStageBaseTree } from './selectStageBaseTree';
import { stageViewKeyOf } from './stageViewKeyOf';
import { stageViewTitleOf } from './stageViewTitleOf';

type Params = {
  readonly viewId: StageViewId;
};

type NextParams = Params & {
  readonly tree: PaneNode;
};

const SIDES: ReadonlyArray<PaneSide> = ['left', 'right', 'top', 'bottom'];

const nextOf = ({ tree, viewId }: NextParams): string | null => {
  const views = paneLeavesOf({ tree }).map(({ id }) => id);
  const near = SIDES.flatMap((side) => {
    const found = paneNeighbourOf({ tree, fromId: viewId, side });
    return found !== null && views.includes(found) ? [found] : [];
  });
  const others = [...near, ...views].filter((id) => id !== viewId);
  return others.find((id) => stagePlaceIdOf({ id }) === null) ?? others[0] ?? null;
};

export const closeStageView = async ({ viewId }: Params): Promise<void> => {
  const state = useAppStore.getState();
  const workspaceId = state.currentWorkspaceId;
  const tree = selectStageBaseTree({ state });
  const next = tree === null ? null : nextOf({ tree, viewId });
  if (workspaceId === null || next === null) {
    return;
  }
  const isAddress = stageViewKeyOf({ state }) === viewId;
  const nextView = stageViewOf({ id: next });
  if (isAddress && nextView.kind === 'session') {
    focusStageSession({ sessionId: nextView.sessionId });
  }
  if (!isAddress && selectFocusedPlace({ state }) === viewId) {
    state.focusStagePlace({ placeId: null });
  }
  const outcome = await state.closeStageCell({
    workspaceId,
    viewId,
    title: stageViewTitleOf({ sessions: state.sessions, id: viewId }) ?? '',
  });
  if (isAddress && outcome.isDone && nextView.kind === 'place') {
    openStagePlace({ placeId: nextView.placeId });
  }
  noteStageOutcome({ workspaceId, outcome });
};
