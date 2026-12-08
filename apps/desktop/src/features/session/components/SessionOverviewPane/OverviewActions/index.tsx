import { Plus } from '@goodboy/ui/icons';
import { AnchoredPopover, IconButton, useDropdown } from '@goodboy/ui';
import type { Session } from '@goodboy/types';
import { useAppStore } from '../../../../../store';

const NEW_LABEL = 'New in this session';

import { useShortcut } from '../../../../../shared/keyboard/useShortcut';
import { isFocusInsideAsk } from '../../../ask/isFocusInsideAsk';
import { NewFormMenuList } from '../../../../actions/NewFormMenuList';

type Props = {
  readonly session: Session;
};

export const OverviewActions = ({ session }: Props) => {
  const sessionId = session.id;
  const isStudioOpen = useAppStore((state) => state.appStudio !== null);
  const dropdown = useDropdown({ align: 'end', width: 'min-w-50', expectedHeight: 220 });

  useShortcut(
    'overview.newHere',
    () => {
      if (isFocusInsideAsk({})) {
        return false;
      }
      dropdown.toggle();
      return true;
    },
    !isStudioOpen,
    { canDecline: true },
  );

  return (
    <AnchoredPopover
      dropdown={dropdown}
      trigger={
        <IconButton
          icon={Plus}
          label={NEW_LABEL}
          shortcut="overview.newHere"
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
