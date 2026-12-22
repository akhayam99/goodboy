import type { WorkspaceId } from '@goodboy/types';
import type { SliceDeps } from '../../../slice-types';
import type { TerminalPanelKey } from '../state';
import { committedTerminalPanels } from './committedTerminalPanels';
import { gridAfterTerminalPanelClose } from './gridAfterTerminalPanelClose';

type CloseParams = {
  readonly workspaceId: WorkspaceId;
  readonly panelKey: TerminalPanelKey;
};

export const closeTerminalPanel = ({ set, get }: SliceDeps) => {
  return ({ workspaceId, panelKey }: CloseParams): Promise<boolean> =>
    committedTerminalPanels({
      set,
      get,
      workspaceId,
      gridAfter: ({ grid }) => gridAfterTerminalPanelClose({ grid, panelKey }),
      message: 'Terminal panel closed',
      failureTitle: "Couldn't close the panel",
      undoFailureTitle: "Couldn't bring the panel back",
      isUndoable: false,
    });
};
