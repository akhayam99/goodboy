import { Plus } from '@goodboy/ui/icons';
import { AnchoredPopover, IconButton, useDropdown } from '@goodboy/ui';
import type { Session } from '@goodboy/types';

const NEW_LABEL = 'New in this session';

import { NewFormMenuList } from '../../../../actions/NewFormMenuList';

type Props = {
  readonly session: Session;
};

export const OverviewActions = ({ session }: Props) => {
  const sessionId = session.id;
  const dropdown = useDropdown({ align: 'end', width: 'min-w-50', expectedHeight: 220 });

  return (
    <AnchoredPopover
      dropdown={dropdown}
      trigger={
        <IconButton
          icon={Plus}
          label={NEW_LABEL}
          size="xs"
          isTooltipSuppressed={dropdown.open}
          onClick={dropdown.toggle}
          aria-haspopup="menu"
          aria-expanded={dropdown.open}
        />
      }
    >
      <NewFormMenuList facts={{ sessionId }} onClose={dropdown.close} />
    </AnchoredPopover>
  );
};
