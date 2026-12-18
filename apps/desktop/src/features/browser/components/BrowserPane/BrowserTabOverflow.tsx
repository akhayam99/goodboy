import { AnchoredPopover, Button, useDropdown, type MenuEntry } from '@goodboy/ui';
import { AppMenuList } from '../../../actions/AppMenuList';
import type { StripTab } from './browserStripGroupsOf';
import { browserTabGlyphOf } from './browserTabGlyphOf';

type Props = {
  readonly tabs: ReadonlyArray<StripTab>;
};

const MENU_LABEL = 'More tabs';
const ASLEEP_NOTE = 'Asleep, opens at its address and may reload';

export const BrowserTabOverflow = ({ tabs }: Props) => {
  const dropdown = useDropdown({
    width: 'min-w-[220px]',
    expectedHeight: 240,
    expectedWidth: 260,
  });
  const entries: ReadonlyArray<MenuEntry> = tabs.map((item) => ({
    kind: 'item',
    key: item.tab.id,
    label: item.label,
    icon: browserTabGlyphOf({ url: item.tab.url, isAsleep: item.isAsleep }),
    hint: item.isAsleep ? 'asleep' : null,
    tooltip: item.isAsleep ? ASLEEP_NOTE : null,
    onSelect: item.onSelect,
  }));
  return (
    <AnchoredPopover
      dropdown={dropdown}
      anchorClassName="shrink-0"
      trigger={
        <Button
          variant="quiet"
          size="sm"
          data-browser-more=""
          aria-haspopup="menu"
          aria-expanded={dropdown.open}
          aria-label={`${tabs.length} more tabs`}
          onClick={dropdown.toggle}
        >
          {`${tabs.length} more`}
        </Button>
      }
    >
      <AppMenuList label={MENU_LABEL} entries={entries} onClose={dropdown.close} />
    </AnchoredPopover>
  );
};
