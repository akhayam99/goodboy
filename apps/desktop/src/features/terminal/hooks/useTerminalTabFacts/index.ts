import type { SessionId } from '@goodboy/types';
import type { TerminalTab } from '../../../../shared/types/terminal';
import { useOpenSession } from '../../../../shared/hooks/useOpenSession';
import type { TerminalTabFacts, TerminalTabVerbs } from '../../../actions/kinds/terminalTab';
import type { TerminalSplit } from '../../terminalSplitOf';
import type { TerminalWorktree } from '../../terminalWorktrees';
import { useTerminalOutputHandoff } from '../useTerminalOutputHandoff';

type Params = {
  readonly worktree: TerminalWorktree;
  readonly tab: TerminalTab;
  readonly handoffSessionId: SessionId | null;
  readonly canOpenSession: boolean;
  readonly split: TerminalSplit | null;
  readonly verbs?: TerminalTabVerbs | null;
};

export const useTerminalTabFacts = ({
  worktree,
  tab,
  handoffSessionId,
  canOpenSession,
  split,
  verbs = null,
}: Params): TerminalTabFacts | null => {
  const openSession = useOpenSession();
  const handoff = useTerminalOutputHandoff({
    sessionId: handoffSessionId,
    tab,
    projectName: worktree.projectName,
    branch: worktree.branch,
  });
  const { path } = worktree;
  const sessionId = canOpenSession ? worktree.sessionId : null;
  if (
    path === null &&
    sessionId === null &&
    !handoff.canHandOff &&
    split === null &&
    verbs === null
  ) {
    return null;
  }
  return {
    path,
    sessionId,
    onOpenSession: () => {
      if (sessionId !== null) {
        openSession({ sessionId });
      }
    },
    ...(verbs !== null && { verbs }),
    ...(split !== null && {
      split: {
        onSplitRight: () => split.onSplit({ side: 'right' }),
        onSplitDown: () => split.onSplit({ side: 'down' }),
      },
    }),
    ...(handoff.canHandOff && {
      sendOutput: {
        label: 'Send last output to the agent',
        blockedReason: null,
        onSend: handoff.sendLastOutput,
      },
    }),
  };
};
