import type { SessionId } from '@goodboy/types';
import type { DockMoveTarget } from '@goodboy/ui';
import { useAppStore } from '../../../../store';
import { selectGridTool } from '../../../../store/slices/drawer/selectGridTool';
import { focusShellPanel } from '../../../../shared/shellFocus/focusShellPanel';
import { moveShellPanel } from '../../../../shared/shellFocus/moveShellPanel';
import type { RailToolId } from './sessionTools';
import { toggleRailTool } from './toggleRailTool';

type Params = {
  readonly pane: RailToolId;
  readonly sessionId: SessionId | null;
  readonly target: DockMoveTarget | null;
};

export const dropRailTool = async ({ pane, sessionId, target }: Params): Promise<boolean> => {
  const isOpen = (): boolean =>
    selectGridTool({ state: useAppStore.getState(), kind: pane }) !== null;
  if (useAppStore.getState().currentSessionId !== sessionId) {
    return false;
  }
  if (!isOpen()) {
    toggleRailTool({ pane, sessionId });
  }
  if (target === null) {
    focusShellPanel({ key: pane });
    return isOpen();
  }
  if (!isOpen()) {
    return false;
  }
  return moveShellPanel({ key: pane, unit: 'panel', target });
};
