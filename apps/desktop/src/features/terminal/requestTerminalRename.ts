import type { TerminalTabId } from '../../shared/types/terminal';
import { requestRename } from '../../shared/utils/renameRequest';
import { terminalRenameKeyOf } from './terminalRenameKeyOf';

type Params = {
  readonly tabId: TerminalTabId;
};

export const requestTerminalRename = ({ tabId }: Params): void => {
  requestRename({ objectKey: terminalRenameKeyOf({ tabId }), anchorKey: null });
};
