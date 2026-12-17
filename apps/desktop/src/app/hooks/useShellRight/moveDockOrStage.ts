import type { DockGridMove } from '@goodboy/ui';
import { useAppStore } from '../../../store';
import { noteStageRefusal } from '../../../shared/navigation/noteStageRefusal';
import { moveShellPanel } from '../../../shared/shellFocus/moveShellPanel';
import { dockToolLabelOf } from './dockToolLabelOf';

type Params = DockGridMove;

export const moveDockOrStage = async ({ target, ...rest }: Params): Promise<boolean> => {
  const { key } = rest;
  if (target.at !== 'stage') {
    return moveShellPanel({ target, ...rest });
  }
  const state = useAppStore.getState();
  const workspaceId = state.currentWorkspaceId;
  if (workspaceId === null) {
    return false;
  }
  const box = document.querySelector('[data-stage-surfaces]')?.getBoundingClientRect();
  const outcome = await state.placeToolOnStage({
    workspaceId,
    sessionId: state.currentSessionId,
    key,
    anchorId: target.anchorId,
    side: target.side,
    title: dockToolLabelOf({ key }),
    ...(box === undefined || box.width <= 0 || box.height <= 0
      ? {}
      : { room: { width: box.width, height: box.height } }),
  });
  if (!outcome.isDone && outcome.sentence !== null) {
    noteStageRefusal({ workspaceId, sentence: outcome.sentence });
  }
  return outcome.isDone;
};
