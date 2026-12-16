import type { SessionId, WorkspaceId } from '@goodboy/types';
import type { TerminalTabId } from '../../../../shared/types/terminal';
import type { SliceDeps } from '../../../slice-types';
import type { TerminalPanelKey } from '../state';
import { committedTerminalPanels } from './committedTerminalPanels';
import { gridAfterTerminalJoin } from './gridAfterTerminalJoin';

type JoinParams = {
  readonly workspaceId: WorkspaceId;
  readonly sessionId: SessionId | null;
  readonly shellId: TerminalTabId;
  readonly panelKey: TerminalPanelKey;
  readonly index: number;
  readonly known?: ReadonlyArray<TerminalTabId>;
  readonly isUndoable?: boolean;
};

export const joinTerminalShell = ({ set, get }: SliceDeps) => {
  return ({
    workspaceId,
    sessionId,
    shellId,
    panelKey,
    index,
    known,
    isUndoable = true,
  }: JoinParams): Promise<boolean> =>
    committedTerminalPanels({
      set,
      get,
      workspaceId,
      sessionId,
      gridAfter: ({ grid }) => gridAfterTerminalJoin({ grid, shellId, panelKey, index, known }),
      message: 'Shell moved',
      failureTitle: "Couldn't move the shell",
      undoFailureTitle: "Couldn't bring the shell back",
      isUndoable,
    });
};
