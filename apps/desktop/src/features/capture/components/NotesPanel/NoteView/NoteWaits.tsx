import { Button, ICON_SIZE, cn } from '@goodboy/ui';
import { Bell, RefreshCw } from '@goodboy/ui/icons';
import type { ReminderEntry } from '@goodboy/types';
import { useAppStore } from '../../../../../store';
import { captureAtOf } from '../../../captureAtOf';
import { isCaptureOverdue } from '../../../isCaptureOverdue';
import { captureWhenOf } from '../../../captureWhenOf';
import { repeatStateOf } from '../../../repeat/repeatStateOf';
import { repeatWordsOf } from '../../../repeat/repeatWordsOf';
import { noteWhenOf } from '../../../noteWhenOf';

type Props = {
  readonly entry: ReminderEntry;
  readonly now: number;
};

export const NoteWaits = ({ entry, now }: Props) => {
  const at = captureAtOf({ entry, now });
  const missed = repeatStateOf({ entry, now })?.missed ?? 0;
  const isTimed = entry.trigger === 'time' || entry.trigger === 'none';
  const when =
    isTimed && at !== null && missed < 2 ? captureWhenOf({ at, now }) : noteWhenOf({ entry, now });
  if (when === '' || entry.doneAt !== null) {
    return null;
  }
  const repeat = entry.repeatRule === null ? null : repeatWordsOf({ value: entry.repeatRule });
  const Icon = repeat === null ? Bell : RefreshCw;
  const isLate = isCaptureOverdue({ entry, now });
  return (
    <div className="flex min-h-7 min-w-0 items-center gap-tight text-ui">
      <Icon
        size={ICON_SIZE.control}
        aria-hidden
        className={cn('shrink-0', isLate ? 'text-warning' : 'text-info')}
      />
      <span className={cn('min-w-0 truncate', isLate ? 'text-warning' : 'text-foreground')}>
        {when}
      </span>
      {repeat === null ? null : <span className="shrink-0 text-muted-foreground">{repeat}</span>}
      <span className="min-w-0 flex-1" />
      <Button
        variant="quiet"
        size="xs"
        isFlush
        onClick={() => {
          const state = useAppStore.getState();
          const target = { workspaceId: entry.workspaceId, entryId: entry.id };
          void (repeat === null
            ? state.scheduleCapture({ ...target, dueAt: null })
            : state.stopCaptureRepeat(target));
        }}
      >
        {repeat === null ? 'Clear reminder' : 'Stop repeating'}
      </Button>
    </div>
  );
};
