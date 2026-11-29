import type { MenuEntry } from '@goodboy/ui';
import { Clock, Pencil, Play, Trash2 } from '@goodboy/ui/icons';
import type { ReminderEntry } from '@goodboy/types';
import { formatClock } from '../../../../shared/utils/time/formatClock';
import { snoozeTimesOf } from '../../../calendar/reminders/snoozeTimesOf';

type SnoozeParams = {
  readonly until: number;
};

type Params = {
  readonly entry: ReminderEntry;
  readonly now: number;
  readonly canStartSession: boolean;
  readonly onSnooze: (params: SnoozeParams) => void;
  readonly onEdit: () => void;
  readonly onStartSession: () => void;
  readonly onDelete: () => void;
};

export const yourListRowEntriesOf = ({
  entry,
  now,
  canStartSession,
  onSnooze,
  onEdit,
  onStartSession,
  onDelete,
}: Params): ReadonlyArray<MenuEntry> => {
  const times = snoozeTimesOf({ now });
  const isSnoozable = entry.kind !== 'note' && entry.doneAt === null;
  return [
    ...(isSnoozable
      ? [
          {
            kind: 'item',
            key: 'snooze-hour',
            label: 'Snooze 1 hour',
            icon: Clock,
            onSelect: () => onSnooze({ until: times.inAnHour }),
          } satisfies MenuEntry,
          {
            kind: 'item',
            key: 'snooze-tomorrow',
            label: `Snooze to tomorrow ${formatClock({ at: times.tomorrowMorning })}`,
            icon: Clock,
            onSelect: () => onSnooze({ until: times.tomorrowMorning }),
          } satisfies MenuEntry,
        ]
      : []),
    { kind: 'item', key: 'edit', label: 'Edit', icon: Pencil, onSelect: onEdit },
    ...(canStartSession
      ? [
          {
            kind: 'item',
            key: 'start-session',
            label: 'Start a session',
            icon: Play,
            onSelect: onStartSession,
          } satisfies MenuEntry,
        ]
      : []),
    {
      kind: 'item',
      key: 'delete',
      label: 'Delete',
      icon: Trash2,
      isDestructive: true,
      onSelect: onDelete,
    },
  ];
};
