import { AnchoredPopover, Button, useDropdown } from '@goodboy/ui';
import type { Meeting } from '@goodboy/types';
import { AppMenuList } from '../../actions/AppMenuList';
import { formatClock } from '../../../shared/utils/time/formatClock';
import { runMerge } from '../merge/runMerge';

type Props = {
  readonly meeting: Meeting;
  readonly targets: ReadonlyArray<Meeting>;
  readonly isBusy: boolean;
};

const LABEL = 'Merge into another meeting';

export const MeetingMergeMenu = ({ meeting, targets, isBusy }: Props) => {
  const dropdown = useDropdown({
    disabled: isBusy,
    align: 'start',
    width: 'min-w-50',
    expectedHeight: 220,
  });
  if (targets.length === 0) {
    return null;
  }
  return (
    <AnchoredPopover
      dropdown={dropdown}
      trigger={
        <Button
          size="sm"
          variant="quiet"
          disabled={isBusy}
          aria-haspopup="menu"
          aria-expanded={dropdown.open}
          onClick={dropdown.toggle}
        >
          {LABEL}
        </Button>
      }
    >
      <AppMenuList
        label={LABEL}
        entries={[
          { kind: 'header', key: 'header', label: 'Move this transcript into' },
          ...targets.map((target) => ({
            kind: 'item' as const,
            key: target.id,
            label: target.titleSnapshot,
            hint: formatClock({ at: target.startAt }),
            onSelect: () => void runMerge({ from: meeting, into: target }),
          })),
        ]}
        onClose={dropdown.close}
      />
    </AnchoredPopover>
  );
};
