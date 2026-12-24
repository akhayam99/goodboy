import type { SessionId } from '@goodboy/types';
import type { TerminalSelection, TerminalTab, TerminalTabId } from '../../shared/types/terminal';
import {
  activeTabOf,
  selectedWorktree,
  type TerminalGroup,
  type TerminalWorktree,
} from './terminalWorktrees';

type Params = {
  readonly groups: ReadonlyArray<TerminalGroup>;
  readonly selectedId: TerminalTabId | null;
  readonly selectedWorktreeKey: string | null;
  readonly focusSessionId: SessionId | null;
  readonly storedSelection: TerminalSelection | null;
  readonly worktreeActive: Readonly<Record<string, TerminalTabId>>;
};

export type ShownTerminal = {
  readonly worktree: TerminalWorktree | null;
  readonly selected: TerminalTab | null;
};

export const shownTerminalOf = ({
  groups,
  selectedId,
  selectedWorktreeKey,
  focusSessionId,
  storedSelection,
  worktreeActive,
}: Params): ShownTerminal => {
  const hasPlaceSelection = selectedId !== null || selectedWorktreeKey !== null;
  const selection: TerminalSelection = hasPlaceSelection
    ? { sessionId: focusSessionId, worktree: selectedWorktreeKey, terminalId: selectedId }
    : (storedSelection ?? { sessionId: focusSessionId, worktree: null, terminalId: null });
  const worktree = selectedWorktree({
    groups,
    selection,
    focusSessionId: focusSessionId ?? selection.sessionId,
  });
  if (worktree === null) {
    return { worktree: null, selected: null };
  }
  return {
    worktree,
    selected: activeTabOf({ worktree, active: worktreeActive, terminalId: selection.terminalId }),
  };
};
