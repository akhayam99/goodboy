import type { DockMoveTarget } from '@goodboy/ui';
import { useAppStore } from '../../../../store';
import { noteStageRefusal } from '../../../../shared/navigation/noteStageRefusal';
import { moveShellPanel } from '../../../../shared/shellFocus/moveShellPanel';
import { moveDockOrStage } from '../../../hooks/useShellRight/moveDockOrStage';
import { dockToolLabelOf } from '../../../hooks/useShellRight/dockToolLabelOf';

type Params = {
  readonly toolKey: string;
  readonly target: DockMoveTarget | null;
};

export const dropStageGuest = async ({ toolKey, target }: Params): Promise<boolean> => {
  if (target === null) {
    return false;
  }
  if (target.at === 'stage') {
    return moveDockOrStage({ key: toolKey, unit: 'panel', target });
  }
  const state = useAppStore.getState();
  const workspaceId = state.currentWorkspaceId;
  if (workspaceId === null) {
    return false;
  }
  const outcome = await state.returnToolFromStage({
    workspaceId,
    sessionId: state.currentSessionId,
    key: toolKey,
    title: dockToolLabelOf({ key: toolKey }),
  });
  if (!outcome.isDone) {
    if (outcome.sentence !== null) {
      noteStageRefusal({ workspaceId, sentence: outcome.sentence });
    }
    return false;
  }
  return moveShellPanel({ key: toolKey, unit: 'panel', target });
};
