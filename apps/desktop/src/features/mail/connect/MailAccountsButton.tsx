import type { WorkspaceId } from '@goodboy/types';
import {
  AnchoredPopover,
  IconButton,
  POPOVER_WIDTH_CLASS,
  POPOVER_WIDTH_PX,
  ScrollFade,
  useDropdown,
} from '@goodboy/ui';
import { Plug } from '@goodboy/ui/icons';
import { MailAccounts } from './MailAccounts';

type Props = {
  readonly workspaceId: WorkspaceId;
};

const EXPECTED_HEIGHT_PX = 480;

export const MailAccountsButton = ({ workspaceId }: Props) => {
  const dropdown = useDropdown({
    width: POPOVER_WIDTH_CLASS.studio,
    expectedWidth: POPOVER_WIDTH_PX.studio,
    expectedHeight: EXPECTED_HEIGHT_PX,
  });
  return (
    <AnchoredPopover
      dropdown={dropdown}
      role="dialog"
      ariaLabel="Mail accounts"
      trigger={
        <IconButton
          icon={Plug}
          label="Mail accounts"
          aria-expanded={dropdown.open}
          onClick={dropdown.toggle}
        />
      }
    >
      <ScrollFade className="min-h-0" viewportClassName="p-default">
        <MailAccounts workspaceId={workspaceId} />
      </ScrollFade>
    </AnchoredPopover>
  );
};
