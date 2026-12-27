import { CONCEPT_ICONS } from '../../../../shared/components/conceptIcons';
import { ICON_SIZE } from '@goodboy/ui';
import type { SessionId } from '@goodboy/types';
import type { TerminalTab } from '../../../../shared/types/terminal';
import { useTerminalTabFacts } from '../../hooks/useTerminalTabFacts';
import { TerminalTabMenu } from '../../../actions/TerminalTabMenu';
import { ObjectMenuOrVerb } from '../../../actions/ObjectMenuOrVerb';
import type { TerminalTabVerbs } from '../../../actions/kinds/terminalTab';
import type { TerminalSplit } from '../../terminalSplitOf';
import type { TerminalWorktree } from '../../terminalWorktrees';

type Props = {
  readonly worktree: TerminalWorktree;
  readonly tab: TerminalTab;
  readonly handoffSessionId: SessionId | null;
  readonly canOpenSession?: boolean;
  readonly isMenuOnly?: boolean;
  readonly split?: TerminalSplit | null;
  readonly verbs?: TerminalTabVerbs | null;
};

export const TerminalStripActions = ({
  worktree,
  tab,
  handoffSessionId,
  canOpenSession = true,
  isMenuOnly = false,
  split = null,
  verbs = null,
}: Props) => {
  const facts = useTerminalTabFacts({
    worktree,
    tab,
    handoffSessionId,
    canOpenSession,
    split,
    verbs,
  });
  if (facts === null) {
    return null;
  }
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
