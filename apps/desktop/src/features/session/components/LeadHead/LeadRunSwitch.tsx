import {
  AnchoredPopover,
  ICON_SIZE,
  MENU_MAX_WIDTH,
  MenuTriggerButton,
  useDropdown,
} from '@goodboy/ui';
import { ChevronDown } from '@goodboy/ui/icons';
import type { AgentId, SessionId } from '@goodboy/types';
import { useAppStore } from '../../../../store';
import { LeadRunMenu } from './LeadRunMenu';

type Props = {
  readonly sessionId: SessionId;
  readonly agentId: AgentId;
};

export const LeadRunSwitch = ({ sessionId, agentId }: Props) => {
  const dropdown = useDropdown({
    align: 'start',
    width: 'min-w-[200px]',
    maxWidth: MENU_MAX_WIDTH,
    expectedHeight: 240,
    expectedWidth: 280,
  });
  const count = useAppStore((state) => state.autoTreeViews[sessionId]?.length ?? 0);
  if (count < 2) {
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
      <LeadRunMenu sessionId={sessionId} agentId={agentId} onClose={dropdown.close} />
    </AnchoredPopover>
  );
};
