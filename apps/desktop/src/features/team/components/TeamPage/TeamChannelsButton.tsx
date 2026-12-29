import type { SlackIntegrationBinding, WorkspaceId } from '@goodboy/types';
import {
  AnchoredPopover,
  IconButton,
  POPOVER_WIDTH_CLASS,
  POPOVER_WIDTH_PX,
  useDropdown,
} from '@goodboy/ui';
import { SlidersHorizontal } from '@goodboy/ui/icons';
import { SlackChannels } from '../../../integrations/slack/SlackSettings/SlackChannels';

type Props = {
  readonly workspaceId: WorkspaceId;
  readonly slack: SlackIntegrationBinding;
};

const EXPECTED_HEIGHT_PX = 480;

export const TeamChannelsButton = ({ workspaceId, slack }: Props) => {
  const dropdown = useDropdown({
    width: POPOVER_WIDTH_CLASS.studio,
    expectedWidth: POPOVER_WIDTH_PX.studio,
    expectedHeight: EXPECTED_HEIGHT_PX,
  });
  return (
    <AnchoredPopover
      dropdown={dropdown}
      role="dialog"
      ariaLabel="Choose channels"
      trigger={
        <IconButton
          icon={SlidersHorizontal}
          label="Choose channels"
          aria-expanded={dropdown.open}
          onClick={dropdown.toggle}
        />
      }
    >
      <div className="p-default">
        <SlackChannels workspaceId={workspaceId} slack={slack} />
      </div>
    </AnchoredPopover>
  );
};
