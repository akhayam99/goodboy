import {
  AnchoredPopover,
  ICON_SIZE,
  MENU_MAX_WIDTH,
  MenuTriggerButton,
  useDropdown,
} from '@goodboy/ui';
import { ChevronDown } from '@goodboy/ui/icons';
import type { AgentId, Session } from '@goodboy/types';
import { useSessionRuns } from '../../hooks/useSessionRuns';
import { sessionRunCountsOf } from '../../sessionRunCountsOf';
import { LeadRunMenu } from './LeadRunMenu';

type Props = {
  readonly session: Session;
  readonly agentId: AgentId;
};

export const LeadRunSwitch = ({ session, agentId }: Props) => {
  const dropdown = useDropdown({
    align: 'start',
    width: 'min-w-[200px]',
    maxWidth: MENU_MAX_WIDTH,
    expectedHeight: 240,
    expectedWidth: 280,
  });
  const runs = useSessionRuns({ session });
  if (sessionRunCountsOf({ runs }).runs < 2) {
    return null;
  }
  return (
    <AnchoredPopover
      dropdown={dropdown}
      anchorClassName="shrink-0"
      trigger={
        <MenuTriggerButton
          label="Switch run"
          isOpen={dropdown.open}
          size="control"
          onClick={dropdown.toggle}
        >
          <ChevronDown size={ICON_SIZE.row} aria-hidden />
        </MenuTriggerButton>
      }
    >
      <LeadRunMenu session={session} runs={runs} agentId={agentId} onClose={dropdown.close} />
    </AnchoredPopover>
  );
};
