import type { TerminalTabId } from '../../shared/types/terminal';

type Params = {
  readonly tabId: TerminalTabId;
};

export const terminalRenameKeyOf = ({ tabId }: Params): string => `terminal-tab:${tabId}`;
