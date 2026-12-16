import { CONCEPT_ICONS } from '../../../../shared/components/conceptIcons';
import { ICON_SIZE } from '@goodboy/ui';
import type { SessionId } from '@goodboy/types';
import type { TerminalTab } from '../../../../shared/types/terminal';
import { useTerminalOutputHandoff } from '../../hooks/useTerminalOutputHandoff';
import { useOpenSession } from '../../../../shared/hooks/useOpenSession';
import { TerminalTabMenu } from '../../../actions/TerminalTabMenu';
import { ObjectMenuOrVerb } from '../../../actions/ObjectMenuOrVerb';
import type { TerminalTabFacts } from '../../../actions/kinds/terminalTab';
import type { TerminalSplit } from '../../terminalSplitOf';
import type { TerminalWorktree } from '../../terminalWorktrees';

type Props = {
  readonly worktree: TerminalWorktree;
  readonly tab: TerminalTab;
  readonly handoffSessionId: SessionId | null;
  readonly canOpenSession?: boolean;
  readonly isMenuOnly?: boolean;
  readonly split?: TerminalSplit | null;
};

export const TerminalStripActions = ({
  worktree,
  tab,
  handoffSessionId,
  canOpenSession = true,
  isMenuOnly = false,
  split = null,
}: Props) => {
  const openSession = useOpenSession();
  const handoff = useTerminalOutputHandoff({
    sessionId: handoffSessionId,
    tab,
    projectName: worktree.projectName,
    branch: worktree.branch,
  });
  const { path } = worktree;
  const sessionId = canOpenSession ? worktree.sessionId : null;
  if (path === null && sessionId === null && !handoff.canHandOff && split === null) {
    return null;
  }
  const facts: TerminalTabFacts = {
    path,
    isWorkspace: worktree.kind === 'workspace',
    sessionId,
    onOpenSession: () => {
      if (sessionId !== null) {
        openSession({ sessionId });
      }
    },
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
  const menu = (
    <TerminalTabMenu
      label={`More on ${worktree.projectName}`}
      trigger={<CONCEPT_ICONS.more size={ICON_SIZE.control} aria-hidden />}
      facts={facts}
    />
  );
  if (isMenuOnly) {
    return menu;
  }
  return <ObjectMenuOrVerb target={{ kind: 'terminalTab', facts }} menu={menu} />;
};
