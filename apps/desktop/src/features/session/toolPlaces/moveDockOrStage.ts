import type { DockGridMove } from '@goodboy/ui';
import { useAppStore } from '../../../store';
import type { StageRoom } from '../../../store/slices/shellStage/types';
import type { AppState } from '../../../store/types';
import { stagedKeysShownOf } from '../../../shared/navigation/stagedKeysShownOf';
import { noteStageOutcome } from '../../../shared/navigation/noteStageOutcome';
import { dockToolLabelOf } from './dockToolLabelOf';
import { moveShellPanel } from '../../../shared/shellFocus/moveShellPanel';
import { stageToolRoomOf } from './stageToolRoomOf';

type Params = DockGridMove;

type RoomParams = Pick<DockGridMove, 'key'> & {
  readonly state: AppState;
};

const liveRoomOf = ({ state, key }: RoomParams): StageRoom | null => {
  const box = document.querySelector('[data-stage-surfaces]')?.getBoundingClientRect();
  return box === undefined || box.width <= 0 || box.height <= 0
    ? null
    : stageToolRoomOf({ state, toolKey: key, stage: box });
};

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
  const room = target.room ?? liveRoomOf({ state, key });
  const outcome = await state.placeToolOnStage({
    workspaceId,
    key,
    sessionId: state.currentSessionId,
    anchorId: target.anchorId,
    side: target.side,
    title,
    ...(room !== null && { room }),
  });
  return noteStageOutcome({ workspaceId, outcome }).isDone;
};
