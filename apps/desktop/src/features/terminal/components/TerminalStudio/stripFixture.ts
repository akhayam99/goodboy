import type { TerminalExit } from '../../terminalActivityOf';
import type { TerminalWorktree } from '../../terminalWorktrees';

export const STRIP_FIXTURE = {
  worktree: {
    key: 'workspace',
    kind: 'workspace',
    sessionId: null,
    projectId: null,
    projectName: 'payments-api',
    branch: null,
    path: null,
    folder: null,
    tabs: [],
  } satisfies TerminalWorktree,
  exits: new Map<string, TerminalExit>(),
  portsByTerminal: new Map<string, ReadonlyArray<number>>(),
};
