import type { WorkspaceId } from '@goodboy/types';
import type { TerminalTabId } from '../../../../shared/types/terminal';
import type { SliceDeps } from '../../../slice-types';
import type { TerminalPanelSide } from '../state';
import { committedTerminalPanels } from './committedTerminalPanels';
import { gridAfterTerminalSplit } from './gridAfterTerminalSplit';

type SplitParams = {
  readonly workspaceId: WorkspaceId;
  readonly shellId: TerminalTabId;
  readonly side: TerminalPanelSide;
  readonly known?: ReadonlyArray<TerminalTabId>;
};

export const splitTerminalShell = ({ set, get }: SliceDeps) => {
  return ({ workspaceId, shellId, side, known }: SplitParams): Promise<boolean> =>
    committedTerminalPanels({
      set,
      get,
      workspaceId,
      gridAfter: ({ grid }) => gridAfterTerminalSplit({ grid, shellId, side, known }),
      message: 'Shell moved to a new panel',
      failureTitle: "Couldn't split the terminal",
      undoFailureTitle: "Couldn't bring the shell back",
      isUndoable: true,
    });
};
