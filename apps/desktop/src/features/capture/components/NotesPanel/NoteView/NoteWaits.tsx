import { Button, ICON_SIZE, cn } from '@goodboy/ui';
import { Bell } from '@goodboy/ui/icons';
import type { ReminderEntry } from '@goodboy/types';
import { useAppStore } from '../../../../../store';
import { captureAtOf } from '../../../captureAtOf';
import { isCaptureOverdue } from '../../../isCaptureOverdue';
import { captureWhenOf } from '../../../captureWhenOf';
import { noteWhenOf } from '../../../noteWhenOf';

type Props = {
  readonly entry: ReminderEntry;
  readonly now: number;
};

export const NoteWaits = ({ entry, now }: Props) => {
  const at = captureAtOf({ entry });
  const isTimed = entry.trigger === 'time' || entry.trigger === 'none';
  const when = isTimed && at !== null ? captureWhenOf({ at, now }) : noteWhenOf({ entry, now });
  if (when === '' || entry.doneAt !== null) {
    return null;
  }
  const isLate = isCaptureOverdue({ entry, now });
  return (
    <div className="flex min-h-7 min-w-0 items-center gap-tight text-ui">
      <Bell
        size={ICON_SIZE.control}
        aria-hidden
        className={cn('shrink-0', isLate ? 'text-warning' : 'text-info')}
      />
      <span className={cn('min-w-0 flex-1 truncate', isLate ? 'text-warning' : 'text-foreground')}>
        {when}
      </span>
      <Button
        variant="quiet"
        size="xs"
        isFlush
        onClick={() =>
          void useAppStore.getState().scheduleCapture({
            workspaceId: entry.workspaceId,
            entryId: entry.id,
            dueAt: null,
          })
        }
      >
        Clear reminder
      </Button>
    </div>
  );
};
