import { CircleHelp } from '@goodboy/ui/icons';
import { AnchoredPopover, IconButton, Kbd, SelectableRow, useDropdown } from '@goodboy/ui';
import { openGuideChapter } from '../../../../shared/navigation/openGuideChapter';
import { HISTORY_KEYS } from './useHistoryKeys/historyKeys';

export const HistoryKeysHint = () => {
  const dropdown = useDropdown({ align: 'end', expectedWidth: 280, expectedHeight: 240 });
  return (
    <AnchoredPopover
      dropdown={dropdown}
      role="dialog"
      ariaLabel="Help for this page"
      className="flex flex-col gap-default p-default"
      trigger={
        <IconButton
          icon={CircleHelp}
          label="Commits help"
          tooltip="How to edit commits"
          aria-haspopup="dialog"
          aria-expanded={dropdown.open}
          onClick={dropdown.toggle}
        />
      }
    >
      <SelectableRow
        selected={false}
        onClick={() => {
          dropdown.close();
          openGuideChapter({ id: 'commits' });
        }}
        className="rounded-sm px-1 py-1 text-meta text-foreground"
      >
        How to edit commits
      </SelectableRow>
      <p className="px-1 text-meta text-faint-foreground">Keys for this page</p>
      <ul className="flex flex-col gap-tight">
        {HISTORY_KEYS.map((hint) => (
          <li key={hint.label} className="flex items-center gap-tight text-meta">
            <span className="flex w-20 shrink-0 items-center gap-1">
              {hint.keys.map((key) => (
                <Kbd key={key} look="cap">
                  {key}
                </Kbd>
              ))}
            </span>
            <span className="text-muted-foreground">{hint.label}</span>
          </li>
        ))}
      </ul>
    </AnchoredPopover>
  );
};
