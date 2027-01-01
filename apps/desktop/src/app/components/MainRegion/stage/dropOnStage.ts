import { paneLeavesOf, type PaneDropRequest } from '@goodboy/ui';
import { useAppStore } from '../../../../store';
import { stageViewIdOf } from '../../../../store/slices/shellStage/stageViewIdOf';
import { focusStageView } from '../../../../shared/navigation/focusStageView';
import { noteStageOutcome } from '../../../../shared/navigation/noteStageOutcome';
import { openViewBeside } from '../../../../shared/navigation/openViewBeside';
import { selectStageShownTree } from '../../../../shared/navigation/selectStageShownTree';
import { stageViewKeyOf } from '../../../../shared/navigation/stageViewKeyOf';
import { stageViewTitleOf } from '../../../../shared/navigation/stageViewTitleOf';

type Params = {
  readonly request: PaneDropRequest;
};

export const dropOnStage = async ({ request }: Params): Promise<boolean> => {
  const state = useAppStore.getState();
  const { id, zone } = request;
  const viewId = stageViewIdOf({ id });
  const workspaceId = state.currentWorkspaceId;
  const anchorId = zone.kind === 'swap' ? zone.targetId : zone.anchorId;
  if (workspaceId === null || anchorId === '' || stageViewKeyOf({ state }) === null) {
    focusStageView({ id });
    return true;
  }
  if (zone.kind === 'edge') {
    const outcome = await openViewBeside({
      viewId,
      side: zone.side,
      anchorId: stageViewIdOf({ id: zone.anchorId }),
    });
    return outcome.isDone;
  }
  const tree = selectStageShownTree({ state });
  if (tree === null) {
    focusStageView({ id });
    return true;
  }
  const target = stageViewIdOf({ id: zone.targetId });
  const title = stageViewTitleOf({ sessions: state.sessions, id }) ?? '';
  const isOnStage = paneLeavesOf({ tree }).some((leaf) => leaf.id === id);
  const outcome = isOnStage
    ? await state.swapOnStage({ workspaceId, first: target, second: viewId, title })
    : await state.showViewOnStage({ workspaceId, targetId: target, viewId, title });
  if (outcome.isDone) {
    focusStageView({ id });
  }
  return noteStageOutcome({ workspaceId, outcome }).isDone;
};
