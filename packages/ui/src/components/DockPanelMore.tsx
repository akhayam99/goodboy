import { Ellipsis } from '../icons';
import { ICON_SIZE } from '../iconSize';
import { MENU_MAX_WIDTH } from '../menuMaxWidth';
import { useDropdown } from '../useDropdown';
import { AnchoredPopover } from './AnchoredPopover';
import { MenuList } from './ContextMenu/MenuList';
import type { MenuEntry } from './ContextMenu/menuTypes';
import { MenuTriggerButton } from './MenuTriggerButton';

const LABEL = 'More actions';

type Props = {
  readonly entries: ReadonlyArray<MenuEntry>;
};

export const DockPanelMore = ({ entries }: Props) => {
  const dropdown = useDropdown({
    width: 'min-w-[200px]',
    maxWidth: MENU_MAX_WIDTH,
    expectedHeight: 120,
    expectedWidth: 240,
  });
  const closeToTrigger = () => {
    dropdown.close();
    dropdown.containerRef.current?.querySelector<HTMLElement>('button')?.focus();
  };
  return (
    <AnchoredPopover
      dropdown={dropdown}
      anchorClassName="shrink-0"
      trigger={
        <MenuTriggerButton
          label={LABEL}
          isOpen={dropdown.open}
          onClick={(event) => {
            event.stopPropagation();
            dropdown.toggle();
          }}
        >
          <Ellipsis size={ICON_SIZE.control} aria-hidden />
        </MenuTriggerButton>
      }
    >
      <MenuList label={LABEL} entries={entries} onClose={closeToTrigger} />
    </AnchoredPopover>
  );
};
