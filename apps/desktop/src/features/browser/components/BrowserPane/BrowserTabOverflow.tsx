import {
  AnchoredPopover,
  Button,
  POPOVER_WIDTH_CLASS,
  POPOVER_WIDTH_PX,
  SelectableRow,
  useDropdown,
} from '@goodboy/ui';
import type { StripTab } from './browserStripGroupsOf';
import { BrowserFavicon } from './BrowserFavicon';

type Props = {
  readonly tabs: ReadonlyArray<StripTab>;
};

type PickParams = {
  readonly item: StripTab;
};

const LIST_LABEL = 'More tabs';
const ASLEEP_NOTE = 'Asleep, opens where you left it';
const CLOSED_NOTE = 'Closed, reloads at its address when you open it';

const stateWordOf = ({ item }: PickParams): string | null => {
  if (item.isClosed) {
    return 'reloads';
  }
  return item.isAsleep ? 'asleep' : null;
};

const stateNoteOf = ({ item }: PickParams): string | null => {
  if (item.isClosed) {
    return CLOSED_NOTE;
  }
  return item.isAsleep ? ASLEEP_NOTE : null;
};

export const BrowserTabOverflow = ({ tabs }: Props) => {
  const dropdown = useDropdown({
    width: POPOVER_WIDTH_CLASS.compact,
    expectedHeight: 240,
    expectedWidth: POPOVER_WIDTH_PX.compact,
  });

  const pick = ({ item }: PickParams): void => {
    dropdown.close();
    item.onSelect();
  };

  return (
    <AnchoredPopover
      dropdown={dropdown}
      role="dialog"
      ariaLabel={LIST_LABEL}
      tabIndex={-1}
      anchorClassName="shrink-0"
      trigger={
        <Button
          variant="quiet"
          size="sm"
          data-browser-more=""
          aria-haspopup="dialog"
          aria-expanded={dropdown.open}
          aria-label={`${tabs.length} more tabs`}
          onClick={dropdown.toggle}
        >
          {`${tabs.length} more`}
        </Button>
      }
    >
      <ul className="flex flex-col gap-0.5 p-1">
        {tabs.map((item) => {
          const word = stateWordOf({ item });
          const note = stateNoteOf({ item });
          return (
            <li key={item.tab.id}>
              <SelectableRow
                selected={false}
                ariaLabel={[item.label, word, item.turnText]
                  .filter((part) => part !== null)
                  .join(', ')}
                title={note === null ? item.label : `${item.label}. ${note}`}
                tooltipSide="left"
                onClick={() => pick({ item })}
                className="h-7 items-center gap-tight px-2 text-ui"
              >
                <BrowserFavicon
                  url={item.tab.url}
                  isAsleep={item.isAsleep}
                  isLent={item.turnText !== null}
                />
                <span className="min-w-0 flex-1 truncate">{item.label}</span>
                {word === null ? null : (
                  <span className="shrink-0 text-meta text-faint-foreground">{word}</span>
                )}
              </SelectableRow>
            </li>
          );
        })}
      </ul>
    </AnchoredPopover>
  );
};
