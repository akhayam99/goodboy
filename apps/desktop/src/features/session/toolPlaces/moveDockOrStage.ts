import type { DockGridMove } from '@goodboy/ui';
import { useAppStore } from '../../../store';
import { stagedKeysShownOf } from '../../../shared/navigation/stagedKeysShownOf';
import { stageViewKeyOf } from '../../../shared/navigation/stageViewKeyOf';
import { noteStageOutcome } from '../../../shared/navigation/noteStageOutcome';
import { dockToolLabelOf } from './dockToolLabelOf';
import { moveShellPanel } from '../../../shared/shellFocus/moveShellPanel';
import { liveToolRoomOf } from './liveToolRoomOf';

type Params = DockGridMove;

export const moveDockOrStage = async ({ target, ...rest }: Params): Promise<boolean> => {
  const { key } = rest;
  const state = useAppStore.getState();
  const workspaceId = state.currentWorkspaceId;
  const title = dockToolLabelOf({ key });
  if (target.at !== 'stage') {
    if (workspaceId === null || !stagedKeysShownOf({ state }).includes(key)) {
      return moveShellPanel({ target, ...rest });
    }
    const outcome = await state.returnToolFromStage({ workspaceId, key, title, target });
    return noteStageOutcome({ workspaceId, outcome }).isDone;
  }
  if (workspaceId === null) {
    return false;
  }
  const room = target.room ?? liveToolRoomOf({ state, key });
  const outcome = await state.placeToolOnStage({
    workspaceId,
    key,
    soloId: stageViewKeyOf({ state }),
    anchorId: target.anchorId,
    side: target.side,
    title,
    ...(room !== null && { room }),
  });
  return noteStageOutcome({ workspaceId, outcome }).isDone;
};
